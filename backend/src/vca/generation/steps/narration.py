"""Step `narration`: photos + transcription + narration prompt → the narrative script. Provider: Claude."""

from pydantic import BaseModel

from vca import claude, storage

PROVIDERS = ("claude",)


class Input(BaseModel):
    photo_paths: list[str]
    transcription: str
    prompt: str


class Output(BaseModel):
    script: str
    request_id: str | None = None


async def run(inp: Input, cfg: dict) -> Output:
    photos = await storage.read(*inp.photo_paths)
    script, request_id = await claude.write_script(photos, inp.transcription, inp.prompt, cfg)
    return Output(script=script, request_id=request_id)
