"""Voice profiles: clone a family member's voice (consent required) and list those usable for a patient."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

import httpx
from fastapi import APIRouter, Form, HTTPException, UploadFile
from pydantic import BaseModel

from vca import db, elevenlabs
from vca.api.auth import UserId, require_member
from vca.audio import InvalidAudio, to_mp3
from vca.settings import settings

router = APIRouter()

CONSENT_TEXT = (
    "J'autorise Réminiscence à créer une copie de ma voix à partir de cet échantillon, avec le service ElevenLabs. "
    "Cette voix servira uniquement à raconter les souvenirs des patients auxquels je suis rattaché, "
    "et pourra être choisie par les autres proches de ces patients. L'échantillon n'est pas conservé."
)

_COLUMNS = """v.id, v.name, v.voice_id, v.consent_text, v.consented_at, v.mode, v.created_at, v.preview_url,
              v.profile_id as owner_id, p.display_name as owner_name"""


class Consent(BaseModel):
    text: str


class VoiceProfile(BaseModel):
    id: UUID
    name: str
    voice_id: str
    consent_text: str
    consented_at: datetime
    mode: str
    created_at: datetime
    owner_id: UUID
    owner_name: str
    preview_url: str | None


@router.get("/voice-profiles/consent")
def consent(_: UserId) -> Consent:
    return Consent(text=CONSENT_TEXT)


@router.post("/voice-profiles", status_code=201)
def create_voice_profile(
    user_id: UserId, name: Annotated[str, Form()], consent: Annotated[bool, Form()], sample: UploadFile
) -> VoiceProfile:
    if not consent:
        raise HTTPException(400, "Le consentement est obligatoire pour cloner une voix")
    try:
        mp3 = to_mp3(sample.file.read())
    except InvalidAudio as e:
        raise HTTPException(400, "L'échantillon audio est illisible") from e
    try:
        voice_id = elevenlabs.clone_voice(name, mp3)
    except httpx.HTTPError as e:
        raise HTTPException(502, "Le clonage de la voix a échoué, réessayez plus tard") from e
    with db.connection() as conn:
        return conn.execute(
            f"""with v as (
                  insert into voice_profiles (profile_id, name, voice_id, consent_text, consented_at, mode)
                  values (%s, %s, %s, %s, now(), %s) returning *
                ) select {_COLUMNS} from v join profiles p on p.id = v.profile_id""",
            (user_id, name, voice_id, CONSENT_TEXT, settings.elevenlabs_mode),
        ).fetchone()


@router.get("/patients/{patient_id}/voice-profiles")
def list_voice_profiles(patient_id: UUID, user_id: UserId) -> list[VoiceProfile]:
    with db.connection() as conn:
        require_member(conn, user_id, patient_id, "family")
        return conn.execute(
            f"""select {_COLUMNS} from voice_profiles v
                join profiles p on p.id = v.profile_id
                join patient_members m on m.profile_id = v.profile_id and m.patient_id = %s and m.role = 'family'
                order by v.created_at""",
            (patient_id,),
        ).fetchall()
