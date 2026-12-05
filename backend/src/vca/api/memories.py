"""Memories: create a draft with direct-to-Storage uploads, generate, follow progress, preview and publish."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from vca import db, storage
from vca.api.auth import UserId, require_member
from vca.exercise import Exercise
from vca.generation.orchestrator import plan_steps
from vca.generation.steps import STEPS

router = APIRouter()

MAX_PHOTOS = 5
MemoryStatus = Literal["draft", "generating", "ready", "published", "failed"]


class MemoryIn(BaseModel):
    title: str
    voice_profile_id: UUID
    photos: list[str]  # content type of each photo, in order
    recording: str | None = None  # content type of the recording


class Memory(BaseModel):
    id: UUID
    patient_id: UUID
    voice_profile_id: UUID
    title: str
    status: MemoryStatus
    transcription: str | None
    script: str | None
    published_at: datetime | None
    created_at: datetime


class LibraryMemory(Memory):
    cover_url: str  # the first photo, signed, valid 1 h


class MemoryDetail(Memory):
    film_url: str | None  # signed, valid 1 h
    exercise: Exercise | None  # latest version, with the right answers; None for the patient


class Upload(BaseModel):
    kind: Literal["photo", "recording"]
    position: int
    signed_url: str  # PUT the file here, with its Content-Type


class MemoryCreated(BaseModel):
    memory: Memory
    uploads: list[Upload]


class Job(BaseModel):
    id: UUID
    status: Literal["queued", "running", "succeeded", "failed"]
    error: str | None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class Step(BaseModel):
    step: str
    item_index: int
    status: Literal["pending", "running", "succeeded", "failed"]
    mode: Literal["mock", "live"] | None
    error: str | None
    started_at: datetime | None
    finished_at: datetime | None


class Generation(BaseModel):
    status: MemoryStatus  # the memory's status
    job: Job | None  # the latest job
    steps: list[Step]


def _memory(conn, user_id: UUID, memory_id: UUID) -> dict:
    row = conn.execute("select * from memories where id = %s", (memory_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Souvenir introuvable")
    require_member(conn, user_id, row["patient_id"], "family")
    return row


def _generation(conn, memory_id: UUID, status: MemoryStatus) -> Generation:
    job = conn.execute(
        "select * from generation_jobs where memory_id = %s order by created_at desc limit 1", (memory_id,)
    ).fetchone()
    steps = conn.execute(
        """select * from generation_steps where memory_id = %s
           order by array_position(%s::text[], step), item_index""",
        (memory_id, list(STEPS)),
    ).fetchall()
    return Generation(status=status, job=job, steps=steps)


@router.post("/patients/{patient_id}/memories", status_code=201)
def create_memory(patient_id: UUID, body: MemoryIn, user_id: UserId) -> MemoryCreated:
    if not body.title.strip():
        raise HTTPException(400, "Le titre est obligatoire")
    if not 1 <= len(body.photos) <= MAX_PHOTOS:
        raise HTTPException(400, f"Ajoutez de 1 à {MAX_PHOTOS} photos")
    if not all(t.startswith("image/") for t in body.photos):
        raise HTTPException(400, "Seules les images sont acceptées comme photos")
    if body.recording is None:
        raise HTTPException(400, "L'enregistrement est obligatoire")
    if not body.recording.startswith("audio/"):
        raise HTTPException(400, "L'enregistrement doit être un fichier audio")

    with db.connection() as conn:
        require_member(conn, user_id, patient_id, "family")
        usable = conn.execute(
            """select 1 from voice_profiles v
               join patient_members m on m.profile_id = v.profile_id and m.patient_id = %s and m.role = 'family'
               where v.id = %s""",
            (patient_id, body.voice_profile_id),
        ).fetchone()
        if usable is None:
            raise HTTPException(400, "Ce profil vocal n'est pas utilisable pour ce patient")
        memory = conn.execute(
            """insert into memories (patient_id, author_id, voice_profile_id, title) values (%s, %s, %s, %s)
               returning *""",
            (patient_id, user_id, body.voice_profile_id, body.title.strip()),
        ).fetchone()
        files = [("photo", i, f"photo-{i}", t) for i, t in enumerate(body.photos)]
        files.append(("recording", 0, "recording", body.recording))
        uploads = []
        for kind, position, name, content_type in files:
            path = storage.memory_source(memory["id"], name)
            conn.execute(
                """insert into memory_assets (memory_id, kind, position, path, content_type)
                   values (%s, %s, %s, %s, %s)""",
                (memory["id"], kind, position, path, content_type),
            )
            uploads.append(Upload(kind=kind, position=position, signed_url=storage.signed_upload_url(path)))
    return MemoryCreated(memory=memory, uploads=uploads)


@router.get("/patients/{patient_id}/memories")
def list_memories(patient_id: UUID, user_id: UserId) -> list[LibraryMemory]:
    """The library: every memory for the family, only the published ones for the patient."""
    with db.connection() as conn:
        role = require_member(conn, user_id, patient_id)
        rows = conn.execute(
            """select m.*, a.path as cover_path from memories m
               join memory_assets a on a.memory_id = m.id and a.kind = 'photo' and a.position = 0
               where m.patient_id = %s and (%s = 'family' or m.status = 'published')
               order by m.created_at desc""",
            (patient_id, role),
        ).fetchall()
    return [LibraryMemory(**r, cover_url=storage.signed_url(r["cover_path"])) for r in rows]


@router.get("/memories/{memory_id}")
def get_memory(memory_id: UUID, user_id: UserId) -> MemoryDetail:
    """The family's preview; the patient gets a published memory without its exercise (answers stay hidden)."""
    with db.connection() as conn:
        memory = conn.execute("select * from memories where id = %s", (memory_id,)).fetchone()
        role = memory and require_member(conn, user_id, memory["patient_id"])
        if memory is None or (role == "patient" and memory["status"] != "published"):
            raise HTTPException(404, "Souvenir introuvable")
        film = conn.execute(
            "select path from memory_assets where memory_id = %s and kind = 'film'", (memory_id,)
        ).fetchone()
        exercise = conn.execute(
            "select content from exercises where memory_id = %s order by version desc limit 1", (memory_id,)
        ).fetchone()
    return MemoryDetail(
        **memory,
        film_url=film and storage.signed_url(film["path"]),
        exercise=exercise["content"] if exercise and role == "family" else None,
    )


@router.post("/memories/{memory_id}/publish")
def publish(memory_id: UUID, user_id: UserId) -> Memory:
    """Ready → published, for good: a published memory never changes."""
    with db.connection() as conn:
        _memory(conn, user_id, memory_id)
        row = conn.execute(
            """update memories set status = 'published', published_at = now()
               where id = %s and status = 'ready' returning *""",
            (memory_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(409, "Seul un souvenir prêt peut être publié")
        return row


@router.post("/memories/{memory_id}/generate", status_code=202)
def generate(memory_id: UUID, user_id: UserId) -> Generation:
    """Queues a job for a draft or failed memory; otherwise (already queued, running or done) returns the state."""
    with db.connection() as conn:
        memory = _memory(conn, user_id, memory_id)
        if memory["status"] == "published":
            raise HTTPException(409, "Un souvenir publié ne peut plus être relancé")
        if memory["status"] not in ("draft", "failed"):
            return _generation(conn, memory_id, memory["status"])
        sources = conn.execute(
            "select kind, path from memory_assets where memory_id = %s and kind in ('photo', 'recording')",
            (memory_id,),
        ).fetchall()
        missing = {s["kind"] for s in sources if not storage.exists(s["path"])}
        if "recording" in missing:
            raise HTTPException(400, "L'enregistrement n'a pas été envoyé")
        if "photo" in missing:
            raise HTTPException(400, "Une photo n'a pas été envoyée")
        # The partial unique index allows one active job per memory: a concurrent click inserts nothing.
        conn.execute(
            """insert into generation_jobs (memory_id) values (%s)
               on conflict (memory_id) where status in ('queued', 'running') do nothing""",
            (memory_id,),
        )
        conn.execute(
            "update generation_steps set status = 'pending', error = null where memory_id = %s and status = 'failed'",
            (memory_id,),
        )
        plan_steps(conn, memory_id, sum(s["kind"] == "photo" for s in sources))
        conn.execute("update memories set status = 'generating' where id = %s", (memory_id,))
        return _generation(conn, memory_id, "generating")


@router.get("/memories/{memory_id}/generation")
def get_generation(memory_id: UUID, user_id: UserId) -> Generation:
    with db.connection() as conn:
        memory = _memory(conn, user_id, memory_id)
        return _generation(conn, memory_id, memory["status"])
