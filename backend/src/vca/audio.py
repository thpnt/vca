"""FFmpeg helpers. Audio goes through pipes only: nothing is written to disk."""

import subprocess


class InvalidAudio(Exception):
    pass


def to_mp3(data: bytes) -> bytes:
    res = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-vn", "-f", "mp3", "pipe:1"],
        input=data,
        capture_output=True,
    )
    if res.returncode != 0 or not res.stdout:
        raise InvalidAudio(res.stderr.decode(errors="replace"))
    return res.stdout
