"""Claude provider (multimodal: photos as JPEG/PNG bytes). `CLAUDE_MODE=mock` never calls the API.

Each call returns (result, provider request id or None). `cfg` is the step's TOML table, `prompt` the system prompt.
"""

from vca import mock
from vca.exercise import Exercise
from vca.retry import retry
from vca.settings import settings


@retry
async def write_script(photos: list[bytes], transcription: str, prompt: str, cfg: dict) -> tuple[str, str | None]:
    if settings.claude_mode == "mock":
        return await mock.text_fixture("script.txt"), None
    raise NotImplementedError("Claude live narration arrives with #10")


@retry
async def write_exercise(
    photos: list[bytes], script: str, prompt: str, question_count: int, cfg: dict
) -> tuple[Exercise, str | None]:
    if settings.claude_mode == "mock":
        exercise = Exercise.model_validate_json(await mock.fixture("exercise.json"))
        return Exercise(questions=exercise.questions[:question_count]), None
    raise NotImplementedError("Claude live exercise arrives with #10")


@retry
async def write_sound_prompt(photos: list[bytes], script: str, prompt: str, cfg: dict) -> tuple[str, str | None]:
    if settings.claude_mode == "mock":
        await mock.fixture("script.txt")  # same delay as any mock call
        return "Gentle waves on a sandy beach, distant seagulls, light summer breeze.", None
    raise NotImplementedError("Claude live sound prompt arrives with #10")
