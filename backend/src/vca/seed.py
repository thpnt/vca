"""Populate the two authenticated demo accounts. Run with `uv run vca-seed [MEDIA_DIR]`."""

import json
import sys
from datetime import datetime, time, timedelta
from pathlib import Path
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from psycopg.types.json import Jsonb

from vca import db, storage
from vca.api.accounts import _create_auth_user
from vca.exercise import Exercise
from vca.seed_family import EXTRA_EMAILS, seed_family
from vca.seed_sessions import seed_sessions
from vca.supabase_admin import admin

DEMO_FAMILY = "demo-proche@vca-demo.dev"
DEMO_PATIENT = "demo-patient@vca-demo.dev"
DEMO_PASSWORD = "demo-vca-2026"
DEMO_DIR = Path(__file__).with_name("demo")
PARIS = ZoneInfo("Europe/Paris")

# Author, narrator, state, days before the last Noël session.
STORIES = {
    "noel": ("Léa", "Léa", "published", 0),
    "wimereux": ("Tom", "Tom", "published", 1),
    "mariage": ("Marc", "Marc", "published", 6),
    "anniversaire": ("Léa", "Léa", "published", 13),
    "enfance": ("Tom", "Tom", "published", 38),
    "naissance": ("Marc", "Tom", "ready", 20),
    "potager": ("Léa", "Léa", "draft", 2),
    "mamie-lea": ("Léa", "Léa", "published", 323),
    "fou-rire": ("Inès", "Inès", "published", 190),
}


def _account(conn, email: str, name: str) -> UUID:
    profile = conn.execute("select id, display_name from profiles where email = %s", (email,)).fetchone()
    if not profile:
        return _create_auth_user(email, DEMO_PASSWORD, name)
    if profile["display_name"] != name:
        admin().auth.admin.update_user_by_id(str(profile["id"]), {"user_metadata": {"display_name": name}})
        conn.execute("update profiles set display_name = %s where id = %s", (name, profile["id"]))
    return profile["id"]


def _replace_patient_data(conn, family_id, login_id, obsolete):
    # The login identifies the fixture patient even if the demo family has created another patient.
    patient = conn.execute(
        """select p.id from patients p join patient_members m on m.patient_id = p.id
           where p.created_by = %s and m.profile_id = %s and m.role = 'patient'""",
        (family_id, login_id),
    ).fetchone()
    if patient:
        patient_id = patient["id"]
        paths = conn.execute(
            """select a.path from memory_assets a join memories m on m.id = a.memory_id where m.patient_id = %s
               union all select audio_path from patient_messages where patient_id = %s and audio_path is not null""",
            (patient_id, patient_id),
        ).fetchall()
        obsolete.extend(row["path"] for row in paths)
        conn.execute("delete from patient_messages where patient_id = %s", (patient_id,))
        conn.execute("delete from memories where patient_id = %s", (patient_id,))
        conn.execute("delete from patient_members where patient_id = %s", (patient_id,))
    else:
        patient_id = conn.execute(
            "insert into patients (display_name, created_by) values ('Claire Martin', %s) returning id", (family_id,)
        ).fetchone()["id"]
    conn.execute(
        """update patients set display_name = 'Claire Martin',
                  session_rhythm = '3 fois par semaine, à 16 h. Mardi, jeudi et dimanche.'
           where id = %s""",
        (patient_id,),
    )
    conn.execute(
        """delete from voice_profiles v using profiles p
           where p.id = v.profile_id and p.email = any(%s) and v.mode = 'mock'
             and v.consent_text in ('Consentement fictif (données de démonstration).',
                                    'Voix synthétique de démonstration.')
             and not exists (select 1 from memories m where m.voice_profile_id = v.id)""",
        ([DEMO_FAMILY, *EXTRA_EMAILS],),
    )
    return patient_id


def _populate(conn, media_dir, now, uploaded, obsolete):
    family_id = _account(conn, DEMO_FAMILY, "Léa Martin")
    login_id = _account(conn, DEMO_PATIENT, "Claire Martin")
    patient_id = _replace_patient_data(conn, family_id, login_id, obsolete)
    friday = now.date() - timedelta(days=(now.weekday() - 4) % 7)
    if now < datetime.combine(friday, time(16, 8), PARIS):
        friday -= timedelta(weeks=1)
    sunday = datetime.combine(friday + timedelta(days=2), time(16), PARIS)
    if sunday <= now:
        sunday += timedelta(weeks=1)
    planned = {"wimereux": sunday, "noel": sunday + timedelta(days=1)}
    members, voices = seed_family(
        conn, patient_id, family_id, login_id, datetime.combine(friday - timedelta(days=2), time(12), PARIS)
    )

    def upload(path, data, content_type):
        uploaded.append(path)
        storage.upload(path, data, content_type)

    exercises = {}
    memory_ids = {}
    for slug, (author, narrator, status, days_ago) in STORIES.items():
        folder = DEMO_DIR / slug
        media = media_dir / slug if media_dir else folder
        story = json.loads((folder / "memory.json").read_text())
        created = datetime.combine(friday - timedelta(days=days_ago), time(10), PARIS)
        published = (sunday if slug == "wimereux" else created) if status == "published" else None
        memory_id = conn.execute(
            """insert into memories (patient_id, author_id, voice_profile_id, title, description, status, script,
                                     published_at, scheduled_for, created_at)
               values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id""",
            (
                patient_id,
                members[author],
                voices[narrator],
                story["title"],
                story["description"],
                status,
                story["script"],
                published,
                planned.get(slug),
                created,
            ),
        ).fetchone()["id"]
        memory_ids[slug] = memory_id
        assets = [("photo", storage.memory_source(memory_id, "photo-0"), "photo.jpg", "image/jpeg")]
        if status != "draft":
            assets.append(("film", storage.memory_generated(memory_id, "film.mp4"), "film.mp4", "video/mp4"))
        for kind, path, filename, content_type in assets:
            upload(path, (media / filename).read_bytes(), content_type)
            conn.execute(
                "insert into memory_assets (memory_id, kind, path, content_type) values (%s, %s, %s, %s)",
                (memory_id, kind, path, content_type),
            )
        if status == "draft":
            continue
        versions = [media / "exercise.json"]
        if slug == "noel":
            versions.insert(0, folder / "previous-exercise.json")
        for version, path in enumerate(versions, 1):
            exercise = Exercise.model_validate_json(path.read_bytes())
            exercise_id = conn.execute(
                "insert into exercises (memory_id, version, content) values (%s, %s, %s) returning id",
                (memory_id, version, Jsonb(exercise.model_dump())),
            ).fetchone()["id"]
            if version == 1:
                exercises[slug] = (exercise_id, exercise)

    count = seed_sessions(conn, patient_id, exercises, friday)
    path = storage.patient_message(patient_id, f"{uuid4()}.mp3")
    upload(path, (DEMO_DIR / "reply.mp3").read_bytes(), "audio/mpeg")
    conn.execute(
        """insert into patient_messages (patient_id, memory_id, kind, audio_path, transcript, created_at)
           values (%s, %s, 'voice', %s, %s, %s)""",
        (
            patient_id,
            memory_ids["noel"],
            path,
            "On a tellement ri ce soir-là. Bisous ma Léa.",
            datetime.combine(friday, time(16, 5), PARIS),
        ),
    )
    return count


def seed(media_dir: Path | None) -> None:
    uploaded, obsolete = [], []
    try:
        with db.connection() as conn:
            conn.execute("select pg_advisory_xact_lock(hashtext('vca-seed'))")
            count = _populate(conn, media_dir, datetime.now(PARIS), uploaded, obsolete)
    except Exception:
        storage.remove(uploaded)
        raise
    storage.remove(obsolete)
    print(f"Démo prête : {len(STORIES)} souvenirs, {count} séances.\n  Léa : {DEMO_FAMILY}\n  Claire : {DEMO_PATIENT}")
    print(f"  Mot de passe : {DEMO_PASSWORD}")


def main() -> None:
    try:
        seed(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    finally:
        db.pool.close()
