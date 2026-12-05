"""Step `exercise`: photos + script + exercise prompt → MCQ (`vca.exercise.Exercise`). Provider: Claude."""

from pydantic import BaseModel

from vca import claude, storage
from vca.exercise import Exercise

PROVIDERS = ("claude",)


class Input(BaseModel):
    photo_paths: list[str]
    script: str
    prompt: str
    question_count: int


class Output(BaseModel):
    exercise: Exercise
    request_id: str | None = None


async def run(inp: Input, cfg: dict) -> Output:
    photos = await storage.read(*inp.photo_paths)
    exercise, request_id = await claude.write_exercise(photos, inp.script, inp.prompt, inp.question_count, cfg)
    return Output(exercise=exercise, request_id=request_id)
