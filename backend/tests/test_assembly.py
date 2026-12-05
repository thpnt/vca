"""Assembly on local fixture files (no Storage): film length = narration + margins, 720p at 30 fps, whatever N."""

import asyncio
import json
import subprocess
from pathlib import Path

import pytest

from vca.generation import config
from vca.generation.steps import assembly

FIXTURES = Path(assembly.__file__).parents[1] / "fixtures"
NARRATION_SECONDS = 6.0  # fixtures/narration.mp3


def probe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate",
         "-of", "json", str(path)],
        capture_output=True, check=True, text=True,
    ).stdout  # fmt: skip
    return json.loads(out)


@pytest.mark.parametrize("photo_count", [1, 5])
def test_film_lasts_narration_plus_margins_in_720p30(tmp_path, photo_count):
    cfg = config.load()["assembly"]
    out = tmp_path / "film.mp4"
    clips = [FIXTURES / "clip.mp4"] * photo_count

    asyncio.run(assembly.assemble(clips, FIXTURES / "narration.mp3", FIXTURES / "ambience.mp3", out, cfg))

    info = probe(out)
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    assert (video["width"], video["height"], video["r_frame_rate"]) == (1280, 720, "30/1")
    assert any(s["codec_type"] == "audio" for s in info["streams"])
    assert float(info["format"]["duration"]) == pytest.approx(NARRATION_SECONDS + 2 * cfg["margin_seconds"], abs=0.1)
