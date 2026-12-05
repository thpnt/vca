"""The exercise format (MCQ), defined here only. Stored as JSON in `exercises.content`."""

from pydantic import BaseModel, Field, model_validator


class Option(BaseModel):
    id: str
    text: str


class Question(BaseModel):
    id: str
    prompt: str
    options: list[Option] = Field(min_length=4, max_length=4)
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
