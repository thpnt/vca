"""ElevenLabs provider. `ELEVENLABS_MODE=mock` never calls the API."""

import httpx

from vca import mock
from vca.retry import retry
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


# Generation calls: each returns (result, provider request id or None). `cfg` is the step's TOML table.


@retry
async def transcribe(audio: bytes, cfg: dict) -> tuple[str, str | None]:
    """Speech-to-text (Scribe) of the recording."""
    if settings.elevenlabs_mode == "mock":
        return await mock.text_fixture("transcription.txt"), None
    raise NotImplementedError("ElevenLabs live transcription arrives with #11")


@retry
async def speak(text: str, voice_id: str, cfg: dict) -> tuple[bytes, str | None]:
    """Text-to-speech with the chosen voice: MP3 bytes."""
    if settings.elevenlabs_mode == "mock":
        return await mock.fixture("narration.mp3"), None
    raise NotImplementedError("ElevenLabs live TTS arrives with #11")


@retry
async def sound_effect(prompt: str, cfg: dict) -> tuple[bytes, str | None]:
    """Sound Effects: a loopable ambience, MP3 bytes."""
    if settings.elevenlabs_mode == "mock":
        return await mock.fixture("ambience.mp3"), None
    raise NotImplementedError("ElevenLabs live sound effects arrive with #11")
