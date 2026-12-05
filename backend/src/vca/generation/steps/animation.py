"""Step `animation` (one run per photo): photo + static animation prompt → short MP4 clip. Provider: Higgsfield."""

import asyncio

from pydantic import BaseModel

from vca import higgsfield, storage

PROVIDERS = ("higgsfield",)


class Input(BaseModel):
    photo_path: str
    prompt: str
    output_path: str


class Output(BaseModel):
    clip_path: str
    request_id: str | None = None


async def run(inp: Input, cfg: dict) -> Output:
    image_url = await asyncio.to_thread(storage.signed_url, inp.photo_path)
    clip, request_id = await higgsfield.animate(image_url, inp.prompt, cfg)
    await storage.write(inp.output_path, clip, "video/mp4")
    return Output(clip_path=inp.output_path, request_id=request_id)
