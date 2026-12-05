import importlib

from fastapi.testclient import TestClient

from vca.api import main
from vca.settings import settings


def test_playground_endpoints_exist_only_when_enabled(monkeypatch):
    monkeypatch.setattr(settings, "playground_enabled", False)
    assert TestClient(importlib.reload(main).app).get("/playground/steps").status_code == 404

    monkeypatch.setattr(settings, "playground_enabled", True)
    assert TestClient(importlib.reload(main).app).get("/playground/steps").status_code == 401  # mounted, auth required
