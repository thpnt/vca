"""Tests run against the real Supabase project: every account they create is deleted afterwards."""

import uuid

import httpx
import pytest
from fastapi.testclient import TestClient

from vca import db, storage
from vca.api.main import app
from vca.settings import settings
from vca.supabase_admin import admin


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def emails():
    """Hands out unique test emails and deletes the matching accounts (and their patients) at teardown."""
    created: list[str] = []

    def new_email(label: str) -> str:
        email = f"test-{label}-{uuid.uuid4().hex[:8]}@vca-test.dev"
        created.append(email)
        return email

    yield new_email

    with db.connection() as conn:
        rows = conn.execute("select id from profiles where email = any(%s)", (created,)).fetchall()
        ids = [r["id"] for r in rows]
        paths = conn.execute(
            """select a.path from memory_assets a join memories m on m.id = a.memory_id
               join patients p on p.id = m.patient_id where p.created_by = any(%s)""",
            (ids,),
        ).fetchall()
        paths += conn.execute(
            """select n.audio_path as path from patient_messages n join patients p on p.id = n.patient_id
               where p.created_by = any(%s) and n.audio_path is not null""",
            (ids,),
        ).fetchall()
        storage.remove([r["path"] for r in paths])
        conn.execute("delete from patients where created_by = any(%s)", (ids,))
    for user_id in ids:
        admin().auth.admin.delete_user(str(user_id))


def sign_in(email: str, password: str) -> dict:
    """Signs in with Supabase Auth like the frontend does and returns the API auth header."""
    res = httpx.post(
        f"{settings.supabase_url}/auth/v1/token?grant_type=password",
        headers={"apikey": settings.vite_supabase_key},
        json={"email": email, "password": password},
    )
    res.raise_for_status()
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def signup(client, emails):
    """Signs up a family member through the API and returns their auth header."""

    def _signup(label: str, display_name: str = "Proche") -> tuple[str, dict]:
        email = emails(label)
        res = client.post("/signup", json={"email": email, "password": "test-pass-123", "display_name": display_name})
        assert res.status_code == 201, res.text
        return email, sign_in(email, "test-pass-123")

    return _signup


@pytest.fixture(autouse=True)
def no_demo(monkeypatch):
    """Demo mode is on by default in generation.toml: tests run the mock pipeline instead."""
    from vca.generation import config

    load = config.load

    def without_demo():
        cfg = load()
        cfg["demo"]["enabled"] = False
        return cfg

    monkeypatch.setattr(config, "load", without_demo)
