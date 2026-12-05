from io import BytesIO

import pytest
from PIL import Image

from vca import photos


def encode(im: Image.Image, fmt: str, **kwargs) -> bytes:
    out = BytesIO()
    im.save(out, fmt, **kwargs)
    return out.getvalue()


def decode(data: bytes) -> Image.Image:
    im = Image.open(BytesIO(data))
    assert im.format == "JPEG" and im.mode == "RGB" and not im.getexif()
    return im


def test_heic_from_an_iphone_becomes_jpeg():
    assert decode(photos.normalize(encode(Image.new("RGB", (64, 48), "orange"), "HEIF"))).size == (64, 48)


def test_exif_rotation_is_applied():
    exif = Image.Exif()
    exif[0x0112] = 6  # orientation: rotate 90° clockwise to display
    assert decode(photos.normalize(encode(Image.new("RGB", (64, 48)), "JPEG", exif=exif))).size == (48, 64)


def test_transparency_is_flattened_on_white():
    im = decode(photos.normalize(encode(Image.new("RGBA", (8, 8), (0, 0, 0, 0)), "PNG")))
    assert im.getpixel((4, 4)) == (255, 255, 255)


def test_large_photos_are_downsized_keeping_their_ratio():
    assert decode(photos.normalize(encode(Image.new("RGB", (8000, 6000)), "WEBP"))).size == (2048, 1536)


def test_unreadable_bytes_raise():
    with pytest.raises(OSError):
        photos.normalize(b"not an image")
