"""Step `transcription`: the recording → its text. Provider: ElevenLabs Scribe."""

from pydantic import BaseModel

from vca import elevenlabs, storage

PROVIDERS = ("elevenlabs",)


class Input(BaseModel):
    recording_path: str


class Output(BaseModel):
    text: str
    request_id: str | None = None


async def run(inp: Input, cfg: dict) -> Output:
    [audio] = await storage.read(inp.recording_path)
    text, request_id = await elevenlabs.transcribe(audio, cfg)
    return Output(text=text, request_id=request_id)
