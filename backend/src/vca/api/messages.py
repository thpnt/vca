"""Patient messages: after a session the patient sends the family a bisou or a short voice message."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Form, HTTPException, UploadFile
from pydantic import BaseModel

from vca import db, storage
from vca.api.auth import UserId, require_member
from vca.audio import InvalidAudio, to_mp3

router = APIRouter()


class Message(BaseModel):
    id: UUID
    patient_id: UUID
    memory_id: UUID | None
    memory_title: str | None
    kind: Literal["bisou", "voice"]
    audio_url: str | None  # voice messages only, signed, valid 1 h
    transcript: str | None
    created_at: datetime


def _message(row: dict) -> Message:
    return Message(**row, audio_url=row["audio_path"] and storage.signed_url(row["audio_path"]))


@router.post("/patients/{patient_id}/messages", status_code=201)
def send_message(
    patient_id: UUID,
    user_id: UserId,
    kind: Annotated[Literal["bisou", "voice"], Form()],
    memory_id: Annotated[UUID | None, Form()] = None,
    audio: UploadFile | None = None,
) -> Message:
    if (kind == "voice") != (audio is not None):
        raise HTTPException(400, "Un message vocal, et lui seul, contient un enregistrement")
    mp3 = None
    if audio is not None:
        try:
            mp3 = to_mp3(audio.file.read())
        except InvalidAudio as e:
            raise HTTPException(400, "L'enregistrement est illisible") from e
    with db.connection() as conn:
        require_member(conn, user_id, patient_id, "patient")
        if memory_id is not None:
            memory = conn.execute("select patient_id from memories where id = %s", (memory_id,)).fetchone()
            if memory is None or memory["patient_id"] != patient_id:
                raise HTTPException(400, "Souvenir inconnu pour ce patient")
        path = None
        if mp3 is not None:
            path = storage.patient_message(patient_id, f"{uuid4()}.mp3")
            storage.upload(path, mp3, "audio/mpeg")
        row = conn.execute(
            """with n as (
                 insert into patient_messages (patient_id, memory_id, kind, audio_path)
                 values (%s, %s, %s, %s) returning *
               ) select n.*, m.title as memory_title from n left join memories m on m.id = n.memory_id""",
            (patient_id, memory_id, kind, path),
        ).fetchone()
    return _message(row)


@router.get("/patients/{patient_id}/messages")
def list_messages(patient_id: UUID, user_id: UserId) -> list[Message]:
    """The patient's latest messages, newest first, for the family."""
    with db.connection() as conn:
        require_member(conn, user_id, patient_id, "family")
        rows = conn.execute(
            """select n.*, m.title as memory_title from patient_messages n left join memories m on m.id = n.memory_id
               where n.patient_id = %s order by n.created_at desc limit 20""",
            (patient_id,),
        ).fetchall()
    return [_message(r) for r in rows]
