"""The demo circle's portrait and voice links must resolve in the shipped frontend."""

import subprocess
from pathlib import Path

from vca.seed_family import EXTRA_EMAILS, PORTRAITS, RECORDINGS, RELATIVES


def test_circle_has_the_prototype_relatives_portraits_and_three_minute_voice_readings():
    media = Path(__file__).resolve().parents[2] / "frontend/public/memoire"
    assert len({key for _, key, _ in RELATIVES}) == 9
    assert len(set(EXTRA_EMAILS)) == 8
    for key in PORTRAITS | {"jeanne"}:
        assert (media / f"{key}.webp").is_file()
    assert len(RECORDINGS) == 6
    for key in RECORDINGS:
        duration = subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "csv=p=0",
                media / "voix" / f"{key}.mp3",
            ]
        )
        assert abs(float(duration) - 180) < 0.1
