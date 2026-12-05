"""Live Higgsfield calls with HTTP faked: a transient error while polling never submits a new generation."""

import asyncio
import functools

import httpx

from vca import higgsfield, retry

CFG = {"model": "m", "poll_interval_seconds": 1, "max_poll_seconds": 10, "prompt": "p"}
DONE = {"status": "completed", "video": {"url": "https://cdn/x"}}


def test_poll_error_is_retried_without_resubmitting(monkeypatch):
    calls = []
    polls = iter([httpx.Response(503), httpx.Response(200, json=DONE)])

    def handle(req: httpx.Request) -> httpx.Response:
        calls.append(req.url.path)
        if req.method == "POST":
            return httpx.Response(200, json={"request_id": "r1"})
        if req.url.host == "cdn":
            return httpx.Response(200, content=b"mp4")
        return next(polls)

    monkeypatch.setattr(higgsfield.settings, "higgsfield_mode", "live")
    monkeypatch.setattr(retry, "BACKOFF", 0)
    monkeypatch.setattr(higgsfield.asyncio, "sleep", functools.partial(asyncio.sleep, 0))
    client = functools.partial(httpx.AsyncClient, transport=httpx.MockTransport(handle))
    monkeypatch.setattr(httpx, "AsyncClient", client)
    assert asyncio.run(higgsfield.animate("https://img", "p", CFG)) == (b"mp4", "r1")
    assert calls == ["/m", "/requests/r1/status", "/requests/r1/status", "/x"]
