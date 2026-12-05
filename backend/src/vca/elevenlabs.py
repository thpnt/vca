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
    res = await _post(
        "/v1/speech-to-text",
        data={"model_id": cfg["model"], "language_code": cfg["language"]},
        files={"file": ("recording.webm", audio, "audio/webm")},
    )
    body = res.json()
    return body["text"], body.get("transcription_id")


@retry
async def speak(text: str, voice_id: str, cfg: dict) -> tuple[bytes, str | None]:
    """Text-to-speech with the chosen voice: MP3 bytes."""
    if settings.elevenlabs_mode == "mock":
        return await mock.fixture("narration.mp3"), None
    # No language_code: eleven_multilingual_v2 infers the language from the text and rejects it.
    res = await _post(
        f"/v1/text-to-speech/{voice_id}",
        params={"output_format": cfg["output_format"]},
        json={
            "text": text,
            "model_id": cfg["model"],
            "voice_settings": {"stability": cfg["stability"], "similarity_boost": cfg["similarity_boost"]},
        },
    )
    return res.content, res.headers.get("request-id")


@retry
async def sound_effect(prompt: str, cfg: dict) -> tuple[bytes, str | None]:
    """Sound Effects: a loopable ambience, MP3 bytes."""
    if settings.elevenlabs_mode == "mock":
        return await mock.fixture("ambience.mp3"), None
    res = await _post(
        "/v1/sound-generation",
        json={
            "text": prompt,
            "model_id": cfg["sound_model"],
            "duration_seconds": cfg["duration_seconds"],
            "loop": cfg["loop"],
            "prompt_influence": cfg["prompt_influence"],
        },
    )
    # Sound Effects documents no request id; take whichever id header the response carries.
    return res.content, res.headers.get("request-id") or res.headers.get("x-trace-id")


async def _post(path: str, **kwargs) -> httpx.Response:
    """Raises httpx errors as is (network, 4xx, 5xx) so the job retry policy can classify them."""
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=120) as client:
        res = await client.post(path, headers={"xi-api-key": settings.elevenlabs_api_key}, **kwargs)
    res.raise_for_status()
    return res
