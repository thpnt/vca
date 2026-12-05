"""Mock provider responses: a 1-2 s delay, then a committed fixture from `vca/generation/fixtures/`."""

import asyncio
import random
from pathlib import Path

FIXTURES = Path(__file__).parent / "generation" / "fixtures"


async def fixture(name: str) -> bytes:
    await asyncio.sleep(random.uniform(1, 2))
    return (FIXTURES / name).read_bytes()


async def text_fixture(name: str) -> str:
    return (await fixture(name)).decode().strip()
