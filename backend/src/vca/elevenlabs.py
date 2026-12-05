"""ElevenLabs provider. `ELEVENLABS_MODE=mock` never calls the API."""

import httpx

from vca.settings import settings

BASE_URL = "https://api.elevenlabs.io"


def clone_voice(name: str, mp3: bytes) -> str:
    """Instant Voice Cloning: returns the new voice_id."""
    if settings.elevenlabs_mode == "mock":
        return settings.elevenlabs_mock_voice_id
    res = httpx.post(
        f"{BASE_URL}/v1/voices/add",
        headers={"xi-api-key": settings.elevenlabs_api_key},
        data={"name": name},
        files={"files": ("sample.mp3", mp3, "audio/mpeg")},
        timeout=60,
    )
    res.raise_for_status()
    return res.json()["voice_id"]
