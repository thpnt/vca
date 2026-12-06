"""Fictional exercise attempts leading up to the birthday session."""

from datetime import date, datetime, time, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from psycopg import Connection

from vca.exercise import Exercise

# Days before the latest Friday. S = seule, I = avec un indice, M = manquée.
# A shorter row is a session the patient left before the last question.
HISTORY = [
    (322, "mamie-lea", "SMI"),
    (189, "fou-rire", "ISM"),
    (52, "mamie-lea", "SSS"),
    (50, "fou-rire", "SIM"),
    (47, "mamie-lea", "SMM"),
    (45, "fou-rire", "MSM"),
    (43, "mamie-lea", "S"),
    (40, "fou-rire", "IMM"),
    (38, "mamie-lea", "SSM"),
    (36, "enfance", "SMS"),
    (31, "fou-rire", "MMM"),
    (29, "mamie-lea", "ISM"),
    (26, "fou-rire", "SMM"),
    (24, "mamie-lea", "SS"),
    (22, "fou-rire", "SSM"),
    (19, "enfance", "SMM"),
    (17, "mamie-lea", "MIM"),
    (15, "fou-rire", "SM"),
    (10, "anniversaire", "SSM"),
    (8, "fou-rire", "MMM"),
    (5, "mariage", "SSM"),
    (3, "mamie-lea", "SSS"),
    (1, "fou-rire", "IMM"),
    (0, "anniversaire", "ISM"),
]


def seed_sessions(conn: Connection, patient_id: UUID, exercises: dict[str, tuple[UUID, Exercise]], friday: date) -> int:
    """Store the timetable, scores and individual answers from the same attempts."""
    for days_ago, story, outcomes in HISTORY:
        exercise_id, exercise = exercises[story]
        started = datetime.combine(
            friday - timedelta(days=days_ago), time(16, 0 if days_ago else 2), ZoneInfo("Europe/Paris")
        )
        complete = len(outcomes) >= len(exercise.questions)
        # Custom media can contain exercises with fewer than three questions.
        answers = list(zip(exercise.questions, outcomes, strict=False))
        finished = started + timedelta(minutes=6 if complete else 3)
        session_id = conn.execute(
            """insert into exercise_sessions (exercise_id, patient_id, status, started_at, finished_at, score,
                                              question_count)
               values (%s, %s, %s, %s, %s, %s, %s) returning id""",
            (
                exercise_id,
                patient_id,
                "completed" if complete else "abandoned",
                started,
                finished,
                sum(result != "M" for _, result in answers) if complete else None,
                len(exercise.questions),
            ),
        ).fetchone()["id"]
        answered_at = started + timedelta(minutes=1)
        rows = []
        for question, result in answers:
            correct = result != "M"
            option_id = (
                question.answer_id if correct else next(o.id for o in question.options if o.id != question.answer_id)
            )
            response_ms = {"S": 6500, "I": 12000, "M": 15500}[result]
            answered_at += timedelta(milliseconds=response_ms)
            rows.append((session_id, question.id, option_id, correct, result == "I", response_ms, answered_at))
        conn.cursor().executemany(
            """insert into exercise_answers
                   (session_id, question_id, option_id, correct, with_hint, response_ms, answered_at)
               values (%s, %s, %s, %s, %s, %s, %s)""",
            rows,
        )
    return len(HISTORY)
