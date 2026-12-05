"""Higgsfield image-to-video provider. `HIGGSFIELD_MODE=mock` never calls the API."""

from vca import mock
from vca.retry import retry
from vca.settings import settings


@retry
async def animate(image_url: str, prompt: str, cfg: dict) -> tuple[bytes, str | None]:
    """Animates a photo given by a URL Higgsfield can fetch (a signed URL): (MP4 bytes, request id)."""
    if settings.higgsfield_mode == "mock":
        return await mock.fixture("clip.mp4"), None
    raise NotImplementedError("Higgsfield live animation arrives with #12")
