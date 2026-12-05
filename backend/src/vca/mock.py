"""Mock provider responses: a 1-2 s delay, then a committed fixture from `vca/generation/fixtures/`.

Fixtures listed in `settings.mock_fail` raise `InvalidOutput` instead (retried, then the step fails).
"""

import asyncio
import random
from pathlib import Path

from vca.retry import InvalidOutput
from vca.settings import settings

FIXTURES = Path(__file__).parent / "generation" / "fixtures"


async def fixture(name: str) -> bytes:
    if name in settings.mock_fail:
        raise InvalidOutput(f"échec simulé de {name}")
    await asyncio.sleep(random.uniform(1, 2))
    return (FIXTURES / name).read_bytes()


async def text_fixture(name: str) -> str:
    return (await fixture(name)).decode().strip()
