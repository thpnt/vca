"""`HIGGSFIELD_MODE=off`: a photo of any size becomes a still clip at the film's size, lasting the clip duration."""

import asyncio
import subprocess

import pytest
from test_assembly import probe

from vca.generation import config
from vca.generation.steps import animation


def test_still_clip_is_the_photo_at_film_size(tmp_path):
    photo, out = tmp_path / "photo.png", tmp_path / "clip.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=red:size=333x501", "-frames:v", "1", str(photo)],
        check=True,
    )  # odd size, portrait

    asyncio.run(animation.still_clip(photo, out, 5))

    a = config.load()["assembly"]
    info = probe(out)
    video = info["streams"][0]
    assert (video["width"], video["height"], video["r_frame_rate"]) == (a["width"], a["height"], f"{a['fps']}/1")
    assert float(info["format"]["duration"]) == pytest.approx(5, abs=0.1)
