"""Exercise sessions: the patient starts one per attempt, answers question by question, or quits."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from vca import db
from vca.api.auth import UserId, require_member
from vca.exercise import Exercise, PatientExercise, grade, hint

router = APIRouter()

# Effective status of session `s`: one left in progress for more than 1 h counts as abandoned (US 57).
_STATUS = """case when s.status = 'in_progress' and s.started_at < now() - interval '1 hour'
             then 'abandoned' else s.status end"""


class Session(BaseModel):
    id: UUID
    exercise_id: UUID
    patient_id: UUID
    status: Literal["in_progress", "completed", "abandoned"]
    started_at: datetime
    finished_at: datetime | None
    score: int | None  # right answers, set when completed
    question_count: int


class SessionStarted(Session):
    exercise: PatientExercise  # never the right answers


class AnswerIn(BaseModel):
    question_id: str
    option_id: str
    response_ms: int = Field(ge=0)  # measured by the client


class AnswerResult(BaseModel):
    correct: bool
    answer_id: str | None  # the right option, revealed once the question is over
    hint: list[str] | None  # after a wrong first answer: the two options left, the right one among them
    session: Session


def _session(conn, user_id: UUID, session_id: UUID) -> dict:
    """The patient's own session, locked so answers are recorded one at a time."""
    row = conn.execute(
        f"""select s.*, {_STATUS} as effective_status, e.content
            from exercise_sessions s join exercises e on e.id = s.exercise_id
            where s.id = %s for update of s""",
        (session_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Session introuvable")
    require_member(conn, user_id, row["patient_id"], "patient")
    if row["effective_status"] != "in_progress":
        raise HTTPException(409, "Cette session est terminée")
    return row


@router.post("/memories/{memory_id}/sessions", status_code=201)
def start(memory_id: UUID, user_id: UserId) -> SessionStarted:
    """A new attempt on the latest exercise version of a published memory."""
    with db.connection() as conn:
        memory = conn.execute("select patient_id, status from memories where id = %s", (memory_id,)).fetchone()
        if memory is None:
            raise HTTPException(404, "Souvenir introuvable")
        require_member(conn, user_id, memory["patient_id"], "patient")
        exercise = conn.execute(
            "select id, content from exercises where memory_id = %s order by version desc limit 1", (memory_id,)
        ).fetchone()
        if memory["status"] != "published" or exercise is None:
            raise HTTPException(404, "Souvenir introuvable")
        content = PatientExercise.model_validate(exercise["content"])
        session = conn.execute(
            """insert into exercise_sessions (exercise_id, patient_id, question_count) values (%s, %s, %s)
               returning *""",
            (exercise["id"], memory["patient_id"], len(content.questions)),
        ).fetchone()
    return SessionStarted(**session, exercise=content)


@router.post("/sessions/{session_id}/answers")
def answer(session_id: UUID, body: AnswerIn, user_id: UserId) -> AnswerResult:
    """Records one answer. A wrong first answer gets a hint and a second try; the last answer completes the session."""
    with db.connection() as conn:
        session = _session(conn, user_id, session_id)
        exercise = Exercise.model_validate(session["content"])
        question = next((q for q in exercise.questions if q.id == body.question_id), None)
        if question is None or body.option_id not in {o.id for o in question.options}:
            raise HTTPException(400, "Réponse inconnue pour cet exercice")
        # The session row is locked (see `_session`): answers to one question cannot race.
        earlier = conn.execute(
            """select option_id, correct from exercise_answers
               where session_id = %s and question_id = %s order by attempt""",
            (session_id, body.question_id),
        ).fetchall()
        if len(earlier) == 2 or (earlier and earlier[0]["correct"]):
            raise HTTPException(409, "Cette question a déjà reçu une réponse")
        if earlier and body.option_id not in hint(question, earlier[0]["option_id"]):
            raise HTTPException(400, "Choisissez l'une des deux réponses proposées")
        correct = body.option_id == question.answer_id
        conn.execute(
            """insert into exercise_answers (session_id, question_id, option_id, correct, response_ms, attempt)
               values (%s, %s, %s, %s, %s, %s)""",
            (session_id, body.question_id, body.option_id, correct, body.response_ms, len(earlier) + 1),
        )
        if not earlier and not correct:
            return AnswerResult(correct=False, answer_id=None, hint=hint(question, body.option_id), session=session)
        answers = conn.execute(
            "select question_id, option_id, correct, attempt from exercise_answers where session_id = %s",
            (session_id,),
        ).fetchall()
        over = {a["question_id"] for a in answers if a["correct"] or a["attempt"] == 2}
        row = session
        if len(over) == session["question_count"]:
            # The score counts the questions found at the first try, without a hint.
            first_tries = {a["question_id"]: a["option_id"] for a in answers if a["attempt"] == 1}
            row = conn.execute(
                """update exercise_sessions set status = 'completed', finished_at = now(), score = %s
                   where id = %s returning *""",
                (grade(exercise, first_tries), session_id),
            ).fetchone()
    return AnswerResult(correct=correct, answer_id=question.answer_id, hint=None, session=row)


@router.post("/sessions/{session_id}/quit")
def quit_session(session_id: UUID, user_id: UserId) -> Session:
    with db.connection() as conn:
        _session(conn, user_id, session_id)
        return conn.execute(
            "update exercise_sessions set status = 'abandoned', finished_at = now() where id = %s returning *",
            (session_id,),
        ).fetchone()


class DashboardAnswer(BaseModel):
    question_id: str
    correct: bool
    attempt: int  # 2: answered after a hint
    answer_text: str  # the question's right option
    response_ms: int
    answered_at: datetime


class DashboardSession(Session):
    memory_id: UUID
    memory_title: str
    answers: list[DashboardAnswer]


@router.get("/patients/{patient_id}/sessions")
def dashboard(patient_id: UUID, user_id: UserId) -> list[DashboardSession]:
    """Every session of the patient, oldest first, with its answers; the family computes the aggregates."""
    with db.connection() as conn:
        require_member(conn, user_id, patient_id, "family")
        return conn.execute(
            f"""select s.id, s.exercise_id, s.patient_id, s.started_at, s.finished_at, s.score, s.question_count,
                      {_STATUS} as status,
                      m.id as memory_id, m.title as memory_title,
                      coalesce((select json_agg(json_build_object('question_id', a.question_id, 'correct', a.correct,
                                  'attempt', a.attempt, 'answer_text', (
                                    select o ->> 'text' from jsonb_array_elements(e.content -> 'questions') q,
                                    jsonb_array_elements(q -> 'options') o
                                    where q ->> 'id' = a.question_id and o ->> 'id' = q ->> 'answer_id'),
                                  'response_ms', a.response_ms, 'answered_at', a.answered_at) order by a.answered_at)
                                from exercise_answers a where a.session_id = s.id), '[]') as answers
               from exercise_sessions s join exercises e on e.id = s.exercise_id
               join memories m on m.id = e.memory_id
               where s.patient_id = %s order by s.started_at""",
            (patient_id,),
        ).fetchall()
