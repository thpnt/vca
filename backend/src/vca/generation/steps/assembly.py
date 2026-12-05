"""Step `assembly`: animations + narration audio + ambience → the film (MP4). Local FFmpeg, no provider.

For a narration of D seconds, N photos and margin m, the film lasts T = D + 2m. Each photo's clip is normalized
(size, fps), turned into a seamless ping-pong loop, then looped to fill its slot; slots are joined by crossfades,
so each slot lasts (T + (N-1)·crossfade) / N. The narration starts after m; the ambience loops under it for all of T.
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
    *clips, narration, ambience = await storage.read(*inp.clip_paths, inp.narration_path, inp.ambience_path)
    with tempfile.TemporaryDirectory() as tmp:
        dir = Path(tmp)
        clip_files = [dir / f"clip{i}.mp4" for i in range(len(clips))]
        for path, data in zip(clip_files, clips, strict=True):
            path.write_bytes(data)
        (dir / "narration.mp3").write_bytes(narration)
        (dir / "ambience.mp3").write_bytes(ambience)
        await assemble(clip_files, dir / "narration.mp3", dir / "ambience.mp3", dir / "film.mp4", cfg)
        film = (dir / "film.mp4").read_bytes()
    await storage.write(inp.output_path, film, "video/mp4")
    return Output(film_path=inp.output_path)


async def assemble(clips: list[Path], narration: Path, ambience: Path, out: Path, cfg: dict) -> None:
    """Writes the film to `out` from local files (also the playground's entry point)."""
    n, fade, margin = len(clips), cfg["crossfade_seconds"], cfg["margin_seconds"]
    total = await _duration(narration) + 2 * margin
    slot = (total + (n - 1) * fade) / n

    with tempfile.TemporaryDirectory() as tmp:
        loops = [Path(tmp) / f"pingpong{i}.mp4" for i in range(n)]
        for clip, loop in zip(clips, loops, strict=True):  # one at a time: `reverse` buffers a whole clip in memory
            await _pingpong(clip, loop, cfg)
        await _mix(loops, narration, ambience, out, total, slot, cfg)


async def _mix(loops: list[Path], narration: Path, ambience: Path, out: Path, total: float, slot: float, cfg: dict):
    n, fade, margin = len(loops), cfg["crossfade_seconds"], cfg["margin_seconds"]
    args: list[str] = []
    for loop in loops:
        args += ["-stream_loop", "-1", "-i", str(loop)]
    args += ["-i", str(narration), "-stream_loop", "-1", "-i", str(ambience)]

    filters = [f"[{i}:v]trim=duration={slot},setpts=PTS-STARTPTS[v{i}]" for i in range(n)]
    video = "[v0]"
    for i in range(1, n):
        filters.append(f"{video}[v{i}]xfade=transition=fade:duration={fade}:offset={i * (slot - fade)}[x{i}]")
        video = f"[x{i}]"
    delay = int(margin * 1000)
    fade_in, fade_out = cfg["ambience_fade_in_seconds"], cfg["ambience_fade_out_seconds"]
    filters += [
        f"[{n}:a]adelay={delay}:all=1,apad,atrim=duration={total}[nar]",
        f"[{n + 1}:a]volume={cfg['ambience_db']}dB,atrim=duration={total},asetpts=PTS-STARTPTS,"
        f"afade=t=in:d={fade_in},afade=t=out:st={total - fade_out}:d={fade_out}[amb]",
        "[nar][amb]amix=inputs=2:duration=first:normalize=0[a]",
    ]
    await _ffmpeg(
        *args, "-filter_complex", ";".join(filters), "-map", video, "-map", "[a]", "-t", str(total),
        "-c:v", "libx264", "-crf", str(cfg["crf"]), "-pix_fmt", "yuv420p", "-r", str(cfg["fps"]),
        "-c:a", "aac", "-movflags", "+faststart", str(out),
    )  # fmt: skip


async def _pingpong(clip: Path, out: Path, cfg: dict) -> None:
    """Normalized clip played forward then backward, so looping it never jumps."""
    w, h, fps = cfg["width"], cfg["height"], cfg["fps"]
    scale = f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps}"
    # The reversed half drops its first frame (= the forward half's last) so the turnaround has no frozen frame.
    graph = f"[0:v]{scale},split[f][b];[b]reverse,trim=start_frame=1,setpts=PTS-STARTPTS[r];[f][r]concat=n=2:v=1[v]"
    await _ffmpeg(
        "-i", str(clip), "-filter_complex", graph, "-map", "[v]", "-an",
        "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-pix_fmt", "yuv420p", str(out),
    )  # fmt: skip


async def _ffmpeg(*args: str) -> None:
    proc = await asyncio.create_subprocess_exec(
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args, stderr=asyncio.subprocess.PIPE
    )
    _, stderr = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg: {stderr.decode(errors='replace')[-500:]}")


async def _duration(path: Path) -> float:
    proc = await asyncio.create_subprocess_exec(
        "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path),
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
    )  # fmt: skip
    stdout, stderr = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe: {stderr.decode(errors='replace')[-500:]}")
    return float(stdout)
