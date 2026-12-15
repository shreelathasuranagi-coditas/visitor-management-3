"""Photo storage (FR-10.5, NFR-3.6, B5, T-5.1/T-5.2/T-5.3).

Every image is re-encoded through Pillow before it touches disk — this both
strips EXIF metadata and normalises the format, so "strip EXIF" and "validate
it's really an image" are the same step. Filenames are opaque UUIDs; the store
is never statically mounted and a reference is never a URL.
"""

import io
import uuid
from pathlib import Path

from fastapi import UploadFile
from PIL import Image

import config

PHOTO_DIR = Path(__file__).resolve().parent.parent / "photo_store"
PHOTO_DIR.mkdir(exist_ok=True)

THUMBNAIL_SIZE = (320, 320)


class PhotoError(Exception):
    pass


def _full_path(ref: str) -> Path:
    return PHOTO_DIR / f"{ref}.jpg"


def _thumb_path(ref: str) -> Path:
    return PHOTO_DIR / f"{ref}_thumb.jpg"


async def store_photo(upload: UploadFile) -> str:
    """Validate, strip EXIF, and persist an uploaded photo. Returns its opaque reference."""
    if upload.content_type not in config.PHOTO_ALLOWED_CONTENT_TYPES:
        raise PhotoError("Photo must be a JPEG or PNG image.")

    raw = await upload.read()
    if len(raw) > config.PHOTO_MAX_BYTES:
        raise PhotoError("Photo is too large (maximum 5 MB).")
    if len(raw) == 0:
        raise PhotoError("No photo was captured.")

    try:
        image = Image.open(io.BytesIO(raw))
        image.load()
    except Exception as exc:
        raise PhotoError("That doesn't look like a valid image.") from exc

    # Re-encoding through a fresh RGB image drops all EXIF/metadata chunks.
    rgb = image.convert("RGB")
    ref = uuid.uuid4().hex

    rgb.save(_full_path(ref), format="JPEG", quality=90)

    thumb = rgb.copy()
    thumb.thumbnail(THUMBNAIL_SIZE)
    thumb.save(_thumb_path(ref), format="JPEG", quality=85)

    return ref


def read_photo(ref: str, size: str) -> bytes | None:
    path = _thumb_path(ref) if size == "thumb" else _full_path(ref)
    if not path.exists():
        return None
    return path.read_bytes()


def delete_photo(ref: str) -> None:
    """Destroy both the full image and its thumbnail (FR-10.1). Idempotent."""
    for path in (_full_path(ref), _thumb_path(ref)):
        path.unlink(missing_ok=True)
