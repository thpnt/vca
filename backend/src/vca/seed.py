"""Demo seed: `uv run vca-seed [MEDIA_DIR]`. Fictional data only; re-running replaces it.

The demo data is everything owned by the DEMO_* accounts: they are deleted (with their patient, memories,
sessions and Storage files) and recreated. Nothing else is touched.

MEDIA_DIR (optional) holds the results of a one-time live generation, one folder per memory (`1/`, `2/`, `3/`),
each with `photo.jpg`, `film.mp4` and `exercise.json`. Without it, the mock fixtures are used.
"""

import json
import random
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

from psycopg.types.json import Jsonb

from vca import db, storage
from vca.api.accounts import _create_auth_user
from vca.exercise import Exercise, grade
from vca.mock import FIXTURES
from vca.settings import settings
from vca.supabase_admin import admin

DEMO_FAMILY = "demo-proche@vca-demo.dev"
DEMO_PATIENT = "demo-patient@vca-demo.dev"
DEMO_PASSWORD = "demo-vca-2026"  # fictional, demo accounts only
TITLES = ["Vacances à Biarritz", "Le mariage de Paul et Hélène", "Le jardin de la rue des Lilas"]


def _clear() -> None:
    with db.connection() as conn:
        ids = [
            r["id"]
            for r in conn.execute(
                "select id from profiles where email = any(%s)", ([DEMO_FAMILY, DEMO_PATIENT],)
            ).fetchall()
        ]
        paths = conn.execute(
            """select a.path from memory_assets a join memories m on m.id = a.memory_id
               join patients p on p.id = m.patient_id where p.created_by = any(%s)""",
            (ids,),
        ).fetchall()
        storage.remove([r["path"] for r in paths])
        conn.execute("delete from patients where created_by = any(%s)", (ids,))
        # Memories cascade with the patient; voice profiles cascade with the profile.
    for user_id in ids:
        admin().auth.admin.delete_user(str(user_id))


def _media(media_dir: Path | None, n: int) -> tuple[bytes, bytes, dict]:
    """(photo jpeg, film mp4, exercise) of the n-th memory (1-based)."""
    if media_dir:
        folder = media_dir / str(n)
        return (
            (folder / "photo.jpg").read_bytes(),
            (folder / "film.mp4").read_bytes(),
            json.loads((folder / "exercise.json").read_text()),
        )
    film = (FIXTURES / "clip.mp4").read_bytes()
    # The cover is a frame of the mock clip, so no extra fixture is needed.
    photo = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-frames:v", "1", "-f", "mjpeg", "pipe:1"],
        input=film,
        capture_output=True,
        check=True,
    ).stdout
    return photo, film, json.loads((FIXTURES / "exercise.json").read_text())


def _sessions(conn, patient_id, exercises: list[tuple]) -> int:
    """About 4 weeks of sessions, a few per week, mostly completed, with scores and speed improving slowly."""
    rng = random.Random(42)  # same history on every run
    afternoon = datetime.now(UTC).replace(hour=14, minute=0, second=0, microsecond=0)
    count = 0
    for day in range(28, 0, -1):
        if rng.random() > 0.7:
            continue
        exercise_id, exercise = rng.choice(exercises)
        progress = (28 - day) / 28
        started = afternoon - timedelta(days=day) + timedelta(minutes=rng.randint(-180, 180))
        questions = exercise.questions
        abandoned = rng.random() < 0.2
        answered = questions[: rng.randint(1, len(questions) - 1)] if abandoned else questions
        at, answers = started, {}
        rows = []
        for q in answered:
            response_ms = int(rng.uniform(4000, 14000) * (1 - 0.4 * progress))
            right = rng.random() < 0.45 + 0.4 * progress
            option = q.answer_id if right else next(o.id for o in q.options if o.id != q.answer_id)
            at += timedelta(milliseconds=response_ms)
            answers[q.id] = option
            rows.append((q.id, option, right, response_ms, at))
        finished = at + timedelta(seconds=rng.randint(5, 40))
        session_id = conn.execute(
            """insert into exercise_sessions (exercise_id, patient_id, status, started_at, finished_at, score,
                                              question_count)
               values (%s, %s, %s, %s, %s, %s, %s) returning id""",
            (
                exercise_id,
                patient_id,
                "abandoned" if abandoned else "completed",
                started,
                finished,
                None if abandoned else grade(exercise, answers),
                len(questions),
            ),
        ).fetchone()["id"]
        conn.cursor().executemany(
            """insert into exercise_answers (session_id, question_id, option_id, correct, response_ms, answered_at)
               values (%s, %s, %s, %s, %s, %s)""",
            [(session_id, *r) for r in rows],
        )
        count += 1
    return count


def seed(media_dir: Path | None) -> None:
    _clear()
    family_id = _create_auth_user(DEMO_FAMILY, DEMO_PASSWORD, "Claire Martin")
    patient_account_id = _create_auth_user(DEMO_PATIENT, DEMO_PASSWORD, "Jeanne Martin")
    with db.connection() as conn:
        patient_id = conn.execute(
            "insert into patients (display_name, created_by) values ('Jeanne Martin', %s) returning id", (family_id,)
        ).fetchone()["id"]
        conn.execute(
            "insert into patient_members (patient_id, profile_id, role) values (%s, %s, 'family'), (%s, %s, 'patient')",
            (patient_id, family_id, patient_id, patient_account_id),
        )
        voice_id = conn.execute(
            """insert into voice_profiles (profile_id, name, voice_id, consent_text, consented_at, mode)
               values (%s, 'Voix de Claire', %s, 'Consentement fictif (données de démonstration).', now(), 'mock')
               returning id""",
            (family_id, settings.elevenlabs_mock_voice_id),
        ).fetchone()["id"]
        script = (FIXTURES / "script.txt").read_text().strip()
        exercises = []
        for n, title in enumerate(TITLES, start=1):
            photo, film, content = _media(media_dir, n)
            exercise = Exercise.model_validate(content)
            created = datetime.now(UTC) - timedelta(days=35 - n)
            memory_id = conn.execute(
                """insert into memories (patient_id, author_id, voice_profile_id, title, status, script,
                                         published_at, created_at)
                   values (%s, %s, %s, %s, 'published', %s, %s, %s) returning id""",
                (patient_id, family_id, voice_id, title, script, created, created),
            ).fetchone()["id"]
            for kind, path, data, ctype in [
                ("photo", storage.memory_source(memory_id, "photo-0"), photo, "image/jpeg"),
                ("film", storage.memory_generated(memory_id, "film.mp4"), film, "video/mp4"),
            ]:
                storage.upload(path, data, ctype)
                conn.execute(
                    "insert into memory_assets (memory_id, kind, path, content_type) values (%s, %s, %s, %s)",
                    (memory_id, kind, path, ctype),
                )
            exercise_id = conn.execute(
                "insert into exercises (memory_id, version, content) values (%s, 1, %s) returning id",
                (memory_id, Jsonb(exercise.model_dump())),
            ).fetchone()["id"]
            exercises.append((exercise_id, exercise))
        sessions = _sessions(conn, patient_id, exercises)
    print(f"Démo prête : {len(TITLES)} souvenirs publiés, {sessions} sessions sur 4 semaines.")
    print(f"  Proche  : {DEMO_FAMILY} / {DEMO_PASSWORD}")
    print(f"  Patient : {DEMO_PATIENT} / {DEMO_PASSWORD}")


def main() -> None:
    seed(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    db.pool.close()
