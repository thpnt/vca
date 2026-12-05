"""Step `tts`: script + voice_id → narration audio (MP3). Provider: ElevenLabs TTS."""

from pydantic import BaseModel

from vca import elevenlabs, storage

PROVIDERS = ("elevenlabs",)


class Input(BaseModel):
    script: str
    voice_id: str
    output_path: str


class Output(BaseModel):
    audio_path: str
    request_id: str | None = None


async def run(inp: Input, cfg: dict) -> Output:
    audio, request_id = await elevenlabs.speak(inp.script, inp.voice_id, cfg)
    await storage.write(inp.output_path, audio, "audio/mpeg")
    return Output(audio_path=inp.output_path, request_id=request_id)
