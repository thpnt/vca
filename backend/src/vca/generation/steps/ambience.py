"""Step `ambience`: photos + script + sound design prompt → loopable ambience (MP3).
Providers: Claude writes a sound prompt, then ElevenLabs Sound Effects renders it."""

from pydantic import BaseModel

from vca import claude, elevenlabs, storage

PROVIDERS = ("claude", "elevenlabs")


class Input(BaseModel):
    photo_paths: list[str]
    script: str
    prompt: str
    output_path: str


class Output(BaseModel):
    audio_path: str
    sound_prompt: str
    request_id: str | None = None  # the Sound Effects request


async def run(inp: Input, cfg: dict) -> Output:
    photos = await storage.read(*inp.photo_paths)
    sound_prompt, _ = await claude.write_sound_prompt(photos, inp.script, inp.prompt, cfg)
    audio, request_id = await elevenlabs.sound_effect(sound_prompt, cfg)
    await storage.write(inp.output_path, audio, "audio/mpeg")
    return Output(audio_path=inp.output_path, sound_prompt=sound_prompt, request_id=request_id)
