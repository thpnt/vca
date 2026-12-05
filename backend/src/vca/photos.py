"""The pipeline's single photo format: whatever the family uploads (HEIC, JPEG, PNG, WebP, TIFF...) is converted once
to an upright sRGB JPEG, long side at most MAX_SIDE px, without metadata (no EXIF, so no GPS position)."""

from io import BytesIO

from PIL import Image, ImageCms, ImageOps
from pillow_heif import register_heif_opener

register_heif_opener()

MAX_SIDE = 2048  # above what Claude looks at (~1568 px) and the 1280x720 film, under Claude's 5 MB image limit
_SRGB = ImageCms.createProfile("sRGB")


def normalize(data: bytes) -> bytes:
    """JPEG bytes of the photo. Raises OSError (PIL.UnidentifiedImageError) when the bytes are not a readable image."""
    with Image.open(BytesIO(data)) as original:
        icc = original.info.get("icc_profile")
        im = ImageOps.exif_transpose(original)
        if im.mode in ("RGBA", "LA", "P", "PA"):
            rgba = im.convert("RGBA")
            im = Image.new("RGB", rgba.size, "white")
            im.paste(rgba, mask=rgba.getchannel("A"))
        else:
            im = im.convert("RGB")
        if icc and (profile := ImageCms.ImageCmsProfile(BytesIO(icc))).profile.xcolor_space == "RGB ":
            im = ImageCms.profileToProfile(im, profile, _SRGB)  # e.g. iPhone Display P3 -> sRGB, colors kept
        im.thumbnail((MAX_SIDE, MAX_SIDE))
        out = BytesIO()
        im.save(out, "JPEG", quality=90)
        return out.getvalue()
