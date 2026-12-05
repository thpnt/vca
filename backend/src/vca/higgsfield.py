"""Higgsfield image-to-video provider. `HIGGSFIELD_MODE=mock` never calls the API."""

import asyncio

import httpx

from vca import mock
from vca.retry import retry
from vca.settings import settings

BASE_URL = "https://api.higgsfield.ai"
# Step config keys that are ours, not request parameters; every other key of `[animation]` is sent as is.
LOCAL_KEYS = ("model", "poll_interval_seconds", "max_poll_seconds", "prompt")
FAILURES = {
    "failed": "Higgsfield failed to animate the photo",
    "nsfw": "Higgsfield moderation rejected the photo or the clip",
    "canceled": "Higgsfield canceled the animation",
}


@retry
async def _mock_clip() -> bytes:
    return await mock.fixture("clip.mp4")


# Each request is retried on its own: a transient error while polling must never submit a new (paid) generation.
@retry
async def _submit(api: httpx.AsyncClient, model: str, body: dict) -> str:
    res = await api.post(f"/{model}", json=body)
    res.raise_for_status()
    return res.json()["request_id"]


@retry
async def _status(api: httpx.AsyncClient, request_id: str) -> dict:
    res = await api.get(f"/requests/{request_id}/status")
    res.raise_for_status()
    return res.json()


@retry
async def _download(url: str) -> bytes:
    # Higgsfield deletes outputs after 7 days: the caller copies the clip into Storage. No auth on the CDN.
    async with httpx.AsyncClient(timeout=120, follow_redirects=True) as cdn:
        clip = await cdn.get(url)
        clip.raise_for_status()
        return clip.content


async def animate(image_url: str, prompt: str, cfg: dict) -> tuple[bytes, str | None]:
    """Animates a photo given by a URL Higgsfield can fetch (a signed URL): (MP4 bytes, request id)."""
    if settings.higgsfield_mode == "mock":
        return await _mock_clip(), None
    params = {k: v for k, v in cfg.items() if k not in LOCAL_KEYS}
    auth = {"Authorization": f"Key {settings.higgsfield_api_key_id}:{settings.higgsfield_api_key_secret}"}
    async with httpx.AsyncClient(base_url=BASE_URL, headers=auth, timeout=60) as api:
        request_id = await _submit(api, cfg["model"], {"image_url": image_url, "prompt": prompt, **params})
        for _ in range(cfg["max_poll_seconds"] // cfg["poll_interval_seconds"]):
            await asyncio.sleep(cfg["poll_interval_seconds"])
            status = await _status(api, request_id)
            if status["status"] == "completed":
                break
            if status["status"] in FAILURES:
                detail = f": {status['error']}" if status.get("error") else ""
                raise RuntimeError(f"{FAILURES[status['status']]} (request {request_id}){detail}")
        else:
            raise RuntimeError(f"Higgsfield did not finish within {cfg['max_poll_seconds']} s (request {request_id})")
    return await _download(status["video"]["url"]), request_id
