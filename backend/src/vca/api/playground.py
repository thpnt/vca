"""Internal step playground: runs one step service synchronously, nothing written to the database.
Mounted only when `PLAYGROUND_ENABLED=true`. Files go through `playground/<uuid>/` in Storage."""

import asyncio
import time
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import ValidationError
from starlette.datastructures import UploadFile

from vca import photos, storage
from vca.api.auth import current_user_id
from vca.generation import config
from vca.generation.steps import STEPS, mode

router = APIRouter(prefix="/playground", dependencies=[Depends(current_user_id)])


@router.get("/steps")
def steps():
    """Per step: its input fields (`*_path` = one file, `*_paths` = files), its config (prompt text included), mode."""
    cfg = config.load()
    return {
        name: {
            "inputs": [f for f in step.Input.model_fields if f != "output_path"],
            "config": cfg[name],
            "mode": mode(name),
        }
        for name, step in STEPS.items()
    }


@router.post("/{name}")
async def run(name: str, request: Request):
    """Multipart form named after the step's Input fields; the `prompt` field overrides the prompt file for this run."""
    if name not in STEPS:
        raise HTTPException(404, "Étape inconnue")
    step = STEPS[name]
    form = await request.form()
    folder = f"playground/{uuid.uuid4()}"
    values: dict = {}
    files: dict[str, UploadFile] = {}
    for field in step.Input.model_fields:
        if field == "output_path":
            values[field] = f"{folder}/output"
        elif field.endswith("_paths"):
            uploads = [f for f in form.getlist(field) if isinstance(f, UploadFile)]
            values[field] = [f"{folder}/{field}-{i}" for i in range(len(uploads))]
            files.update(zip(values[field], uploads, strict=True))
        elif field.endswith("_path"):
            if isinstance(upload := form.get(field), UploadFile):
                values[field] = f"{folder}/{field}"
                files[values[field]] = upload
        elif field in form:
            values[field] = form[field]
    try:
        inp = step.Input.model_validate(values)
    except ValidationError as e:
        raise HTTPException(422, f"Entrées invalides : {e}") from e
    for path, upload in files.items():
        data, content_type = await upload.read(), upload.content_type or "application/octet-stream"
        if path.rpartition("/")[2].startswith("photo"):  # steps expect photos in the pipeline's format
            try:
                data, content_type = await asyncio.to_thread(photos.normalize, data), "image/jpeg"
            except OSError as e:
                raise HTTPException(422, "Photo illisible") from e
        await storage.write(path, data, content_type)

    start = time.perf_counter()
    output, error = None, None
    try:
        output = (await step.run(inp, config.load()[name])).model_dump(mode="json")
    except Exception as e:  # the playground shows provider errors instead of failing the request
        error = f"{type(e).__name__}: {e}"
    duration_ms = round((time.perf_counter() - start) * 1000)
    urls = {k: storage.signed_url(v) for k, v in (output or {}).items() if k.endswith("_path")}
    return {"mode": mode(name), "output": output, "urls": urls, "duration_ms": duration_ms, "error": error}
