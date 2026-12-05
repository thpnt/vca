"""Step `animation` (one run per photo): photo + static animation prompt → short MP4 clip. Provider: Higgsfield.
With `HIGGSFIELD_MODE=off` the clip is the photo itself, still, made locally with FFmpeg."""

import asyncio
import tempfile
from pathlib import Path

from pydantic import BaseModel

from vca import higgsfield, storage
from vca.generation import config
from vca.generation.steps.assembly import _ffmpeg
from vca.settings import settings

PROVIDERS = ("higgsfield",)


class Input(BaseModel):
    photo_path: str
    prompt: str
    output_path: str


class Output(BaseModel):
    clip_path: str
    request_id: str | None = None


async def run(inp: Input, cfg: dict) -> Output:
    if settings.higgsfield_mode == "off":
        (photo,) = await storage.read(inp.photo_path)
        with tempfile.TemporaryDirectory() as tmp:
            src, out = Path(tmp) / f"photo{Path(inp.photo_path).suffix}", Path(tmp) / "clip.mp4"
            src.write_bytes(photo)
            await still_clip(src, out, cfg["duration"])
            await storage.write(inp.output_path, out.read_bytes(), "video/mp4")
        return Output(clip_path=inp.output_path)
    image_url = await asyncio.to_thread(storage.signed_url, inp.photo_path)
    clip, request_id = await higgsfield.animate(image_url, inp.prompt, cfg)
    await storage.write(inp.output_path, clip, "video/mp4")
    return Output(clip_path=inp.output_path, request_id=request_id)


async def still_clip(photo: Path, out: Path, seconds: float) -> None:
    """The photo held still for `seconds`, already at the film's size and fps (assembly then treats it as any clip)."""
    a = config.load()["assembly"]
    w, h, fps = a["width"], a["height"], a["fps"]
    scale = f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1"
    await _ffmpeg(
        "-loop", "1", "-framerate", str(fps), "-i", str(photo), "-t", str(seconds), "-vf", scale,
        "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", str(out),
    )  # fmt: skip
