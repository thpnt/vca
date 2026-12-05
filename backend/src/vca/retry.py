"""Provider call retries: 2 retries with exponential backoff on network errors, 429, 5xx and invalid output.

Decorate each async provider call with `@retry`; other errors (4xx, bugs) fail at once.
"""

import asyncio
import functools
import logging

import httpx
from pydantic import ValidationError

log = logging.getLogger("vca.retry")

ATTEMPTS = 3
BACKOFF = 1.0  # seconds before the 2nd attempt, doubled before each next one


class InvalidOutput(Exception):
    """The provider answered with something unusable. Raise it from live calls; failing mocks raise it too."""


def _retryable(e: Exception) -> bool:
    if isinstance(e, httpx.HTTPStatusError):
        return e.response.status_code == 429 or e.response.status_code >= 500
    return isinstance(e, httpx.TransportError | ValidationError | InvalidOutput)


def retry(fn):
    @functools.wraps(fn)
    async def wrapper(*args, **kwargs):
        for attempt in range(1, ATTEMPTS + 1):
            try:
                return await fn(*args, **kwargs)
            except Exception as e:
                if not _retryable(e):
                    raise
                if attempt == ATTEMPTS:
                    raise RuntimeError(
                        f"Le service n'a pas répondu correctement après {ATTEMPTS} tentatives ({e})"
                    ) from e
                log.warning("%s attempt %d failed: %s", fn.__qualname__, attempt, e)
                await asyncio.sleep(BACKOFF * 2 ** (attempt - 1))

    return wrapper
