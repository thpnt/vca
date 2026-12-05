"""Private `media` bucket. Layout:
memories/<id>/source/ (photos), memories/<id>/generated/ (animations, audio, film),
voice-profiles/<id>/ (samples), patients/<id>/messages/ (patient voice messages),
playground/ (temporary playground files).

Functions are sync (supabase-py); `read`/`write` are the async variants for the worker.
"""

import asyncio
import threading

from storage3.types import CreateSignedUploadUrlOptions
from supabase import create_client

from vca.settings import settings

BUCKET = "media"
_local = threading.local()


def _bucket():
    # One client per thread: the sync HTTP/2 client fails (EAGAIN) when shared by parallel `to_thread` calls.
    if not hasattr(_local, "client"):
        _local.client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    return _local.client.storage.from_(BUCKET)


def memory_source(memory_id, name: str) -> str:
    return f"memories/{memory_id}/source/{name}"


def memory_generated(memory_id, name: str) -> str:
    return f"memories/{memory_id}/generated/{name}"


def patient_message(patient_id, name: str) -> str:
    return f"patients/{patient_id}/messages/{name}"


def signed_upload_url(path: str) -> str:
    """URL the browser PUTs the file to (valid 2 h). Overwrites an existing file."""
    return _bucket().create_signed_upload_url(path, CreateSignedUploadUrlOptions(upsert="true"))["signed_url"]


def signed_url(path: str, expires_in: int = 3600) -> str:
    return _bucket().create_signed_url(path, expires_in)["signedURL"]


def exists(path: str) -> bool:
    folder, _, name = path.rpartition("/")
    return any(f["name"] == name for f in _bucket().list(folder, {"search": name}))


def download(path: str) -> bytes:
    return _bucket().download(path)


def upload(path: str, data: bytes, content_type: str) -> None:
    _bucket().upload(path, data, {"content-type": content_type, "upsert": "true"})


def remove(paths: list[str]) -> None:
    if paths:
        _bucket().remove(paths)


# Async variants for the worker and step services.


async def read(*paths: str) -> list[bytes]:
    return await asyncio.gather(*(asyncio.to_thread(download, p) for p in paths))


async def write(path: str, data: bytes, content_type: str) -> None:
    await asyncio.to_thread(upload, path, data, content_type)
