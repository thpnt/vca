"""Live Claude request building and output checks, with the Anthropic client faked (no network, no API key)."""

import asyncio
from types import SimpleNamespace

import pytest

from vca import claude, retry
from vca.exercise import Exercise

JPEG = b"\xff\xd8\xff\xe0fake"
CFG = {"model": "claude-sonnet-5-5", "max_tokens": 1000, "effort": "low"}


def _exercise(n: int) -> Exercise:
    options = [{"id": c, "text": c} for c in "ab"]
    return Exercise.model_validate(
        {"questions": [{"id": f"q{i}", "prompt": "?", "options": options, "answer_id": "a"} for i in range(n)]}
    )


@pytest.fixture
def fake(monkeypatch):
    sent = {}
    reply = SimpleNamespace(stop_reason="end_turn", parsed_output=None, _request_id="req_1")

    class Client:
        def __init__(self, **_):
            self.messages = SimpleNamespace(parse=self.parse)

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            pass

        async def parse(self, **kwargs):
            sent.update(kwargs)
            return reply

    monkeypatch.setattr(claude.settings, "claude_mode", "live")
    monkeypatch.setattr(retry, "BACKOFF", 0)
    monkeypatch.setattr(claude, "AsyncAnthropic", Client)
    return sent, reply


def test_script_request_and_answer(fake):
    sent, reply = fake
    reply.parsed_output = claude._Text(text=" Bonjour. ")
    assert asyncio.run(claude.write_script([JPEG], "La plage", "PROMPT", CFG)) == ("Bonjour.", "req_1")
    assert sent["system"] == "PROMPT" and sent["output_config"] == {"effort": "low"}
    image, text = sent["messages"][0]["content"]
    assert image["source"]["media_type"] == "image/jpeg" and "La plage" in text["text"]


@pytest.mark.parametrize("count", [1, 2, 3])
def test_exercise_accepts_up_to_the_maximum_question_count(fake, count):
    sent, reply = fake
    reply.parsed_output = _exercise(count)
    assert asyncio.run(claude.write_exercise([JPEG], "s", "p", 3, CFG))[0] == reply.parsed_output
    assert sent["output_format"] is Exercise
    assert "Nombre maximal de questions : 3" in sent["messages"][0]["content"][-1]["text"]


def test_exercise_above_the_maximum_question_count_fails(fake):
    _, reply = fake
    reply.parsed_output = _exercise(4)
    with pytest.raises(RuntimeError, match="3 tentatives"):  # ClaudeOutputError is retried, then gives up
        asyncio.run(claude.write_exercise([JPEG], "s", "p", 3, CFG))


def test_refusal_or_truncation_fails(fake):
    _, reply = fake
    reply.stop_reason = "max_tokens"
    with pytest.raises(RuntimeError, match="3 tentatives"):  # ClaudeOutputError is retried, then gives up
        asyncio.run(claude.write_sound_prompt([JPEG], "s", "p", CFG))
