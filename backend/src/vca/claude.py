"""Claude provider (multimodal: photos as JPEG/PNG/WebP/GIF bytes). `CLAUDE_MODE=mock` never calls the API.

Each call returns (result, provider request id or None). `cfg` is the step's TOML table (model, max_tokens, effort),
`prompt` the system prompt. Every answer is a structured output validated by a Pydantic schema; an unusable answer
raises `ClaudeOutputError`, which counts as a failed attempt.
"""

import base64

from anthropic import AsyncAnthropic
from pydantic import BaseModel, ValidationError

from vca import mock
from vca.exercise import Exercise
from vca.retry import InvalidOutput, retry
from vca.settings import settings


class ClaudeOutputError(InvalidOutput):
    """Claude answered, but the answer is unusable (refusal, truncation, schema violation)."""


class _Text(BaseModel):
    text: str


def _media_type(photo: bytes) -> str:
    if photo.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if photo.startswith(b"\x89PNG"):
        return "image/png"
    if photo[:4] == b"RIFF" and photo[8:12] == b"WEBP":
        return "image/webp"
    if photo.startswith(b"GIF8"):
        return "image/gif"
    raise ValueError("unsupported photo format: Claude accepts JPEG, PNG, WebP or GIF")


async def _ask[T: BaseModel](
    photos: list[bytes], text: str, prompt: str, cfg: dict, schema: type[T]
) -> tuple[T, str | None]:
    content: list = [
        {
            "type": "image",
            "source": {"type": "base64", "media_type": _media_type(p), "data": base64.standard_b64encode(p).decode()},
        }
        for p in photos
    ]
    content.append({"type": "text", "text": text})
    # One client per call: each job runs in its own event loop (asyncio.run), a shared async client would outlive it.
    async with AsyncAnthropic(api_key=settings.claude_api_key) as client:
        try:
            res = await client.messages.parse(
                model=cfg["model"],
                max_tokens=cfg["max_tokens"],
                output_config={"effort": cfg["effort"]},
                system=prompt,
                messages=[{"role": "user", "content": content}],
                output_format=schema,
            )
        except ValidationError as e:  # refusals and truncated JSON also land here
            raise ClaudeOutputError(f"output does not match {schema.__name__}: {e}") from e
    if res.stop_reason != "end_turn" or res.parsed_output is None:
        raise ClaudeOutputError(f"unusable output (stop_reason={res.stop_reason}, request {res._request_id})")
    return res.parsed_output, res._request_id


@retry
async def write_script(photos: list[bytes], description: str, prompt: str, cfg: dict) -> tuple[str, str | None]:
    if settings.claude_mode == "mock":
        return await mock.text_fixture("script.txt"), None
    out, request_id = await _ask(
        photos, f"Description du souvenir par le proche :\n\n{description}", prompt, cfg, _Text
    )
    return out.text.strip(), request_id


@retry
async def write_exercise(
    photos: list[bytes], script: str, prompt: str, question_count: int, cfg: dict
) -> tuple[Exercise, str | None]:
    if settings.claude_mode == "mock":
        exercise = Exercise.model_validate_json(await mock.fixture("exercise.json"))
        return Exercise(questions=exercise.questions[:question_count]), None
    text = f"Script narratif :\n\n{script}\n\nNombre de questions : {question_count}"
    exercise, request_id = await _ask(photos, text, prompt, cfg, Exercise)
    if len(exercise.questions) != question_count:
        raise ClaudeOutputError(f"expected {question_count} questions, got {len(exercise.questions)}")
    return exercise, request_id


@retry
async def write_sound_prompt(photos: list[bytes], script: str, prompt: str, cfg: dict) -> tuple[str, str | None]:
    if settings.claude_mode == "mock":
        await mock.fixture("script.txt")  # same delay as any mock call
        return "Gentle waves on a sandy beach, distant seagulls, light summer breeze.", None
    out, request_id = await _ask(photos, f"Script narratif :\n\n{script}", prompt, cfg, _Text)
    return out.text.strip(), request_id
