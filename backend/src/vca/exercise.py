"""The exercise format (MCQ), defined here only. Stored as JSON in `exercises.content`."""

from collections.abc import Mapping

from pydantic import BaseModel, Field, model_validator


class Option(BaseModel):
    id: str
    text: str


class PatientQuestion(BaseModel):
    """A question as the patient sees it: never the right answer."""

    id: str
    prompt: str
    options: list[Option] = Field(min_length=4, max_length=4)


class PatientExercise(BaseModel):
    questions: list[PatientQuestion]


class Question(PatientQuestion):
    answer_id: str

    @model_validator(mode="after")
    def _check(self):
        ids = [o.id for o in self.options]
        if len(set(ids)) != len(ids):
            raise ValueError(f"question {self.id}: option ids must be unique")
        if self.answer_id not in ids:
            raise ValueError(f"question {self.id}: answer_id is not one of its options")
        return self


class Exercise(BaseModel):
    questions: list[Question] = Field(min_length=1)

    @model_validator(mode="after")
    def _unique_ids(self):
        ids = [q.id for q in self.questions]
        if len(set(ids)) != len(ids):
            raise ValueError("question ids must be unique")
        return self


def grade(exercise: Exercise, answers: Mapping[str, str]) -> int:
    """Number of right answers in `answers` (question id -> chosen option id). Unknown question -> ValueError."""
    key = {q.id: q.answer_id for q in exercise.questions}
    if unknown := sorted(answers.keys() - key.keys()):
        raise ValueError(f"unknown question: {', '.join(unknown)}")
    return sum(key[q] == o for q, o in answers.items())


def hint(question: Question, wrong_option_id: str) -> list[str]:
    """The two options left after a wrong answer: the right one and another wrong one, in the question's order."""
    other = next(o.id for o in question.options if o.id not in (question.answer_id, wrong_option_id))
    return [o.id for o in question.options if o.id in (question.answer_id, other)]
