"""Step `assembly`: animations + narration audio + ambience → the film (MP4). Local FFmpeg, no provider.

shortcut: minimal concat (clips back to back, narration over them, cut to the shortest); no ping-pong loops,
crossfades, ambience mix or margins yet. #6 replaces it with the full assembly from the spec.
"""

import asyncio
import tempfile
from pathlib import Path

from pydantic import BaseModel

from vca import storage

PROVIDERS = ()


class Input(BaseModel):
    clip_paths: list[str]
    narration_path: str
    ambience_path: str
    output_path: str


class Output(BaseModel):
    film_path: str


async def run(inp: Input, cfg: dict) -> Output:
    *clips, narration = await storage.read(*inp.clip_paths, inp.narration_path)
    with tempfile.TemporaryDirectory() as tmp:
        dir = Path(tmp)
        args: list[str] = []
        for i, clip in enumerate(clips):
            (dir / f"clip{i}.mp4").write_bytes(clip)
            args += ["-i", str(dir / f"clip{i}.mp4")]
        (dir / "narration.mp3").write_bytes(narration)
        args += ["-i", str(dir / "narration.mp3")]

        w, h, fps = cfg["width"], cfg["height"], cfg["fps"]
        scale = f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps}"
        filters = ";".join(f"[{i}:v]{scale}[v{i}]" for i in range(len(clips)))
        concat = "".join(f"[v{i}]" for i in range(len(clips))) + f"concat=n={len(clips)}:v=1:a=0[v]"
        out = dir / "film.mp4"
        proc = await asyncio.create_subprocess_exec(
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args,
            "-filter_complex", f"{filters};{concat}", "-map", "[v]", "-map", f"{len(clips)}:a",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", "-movflags", "+faststart", str(out),
            stderr=asyncio.subprocess.PIPE,
        )  # fmt: skip
        _, stderr = await proc.communicate()
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg: {stderr.decode(errors='replace')[-500:]}")
        film = out.read_bytes()
    await storage.write(inp.output_path, film, "video/mp4")
    return Output(film_path=inp.output_path)
