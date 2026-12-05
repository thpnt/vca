from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

# All services share the repo-root .env; real environment variables take precedence.
ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, extra="ignore")

    supabase_url: str
    supabase_service_role_key: str
    database_url: str
    vite_supabase_key: str = ""  # publishable key, only used by tests to sign in
    cors_origins: list[str] = ["http://localhost:5173"]

    # Provider mode: mock never calls the provider; the effective mode is stored on every generation step.
    claude_mode: Literal["mock", "live"] = "mock"
    claude_api_key: str = ""
    # off: no call at all, each photo becomes a still clip (testing the pipeline without paying for animations).
    higgsfield_mode: Literal["mock", "live", "off"] = "mock"
    elevenlabs_mode: Literal["mock", "live"] = "mock"
    # Mock fixtures to fail on every attempt (e.g. MOCK_FAIL='["exercise.json"]'), to exercise retries and relaunch.
    mock_fail: list[str] = []
    higgsfield_api_key_id: str = ""
    higgsfield_api_key_secret: str = ""
    elevenlabs_api_key: str = ""
    # Mock clones return this existing premade voice ("George"), so TTS can still run live without cloning.
    elevenlabs_mock_voice_id: str = "JBFqnCBsd6RMkjVDRZzb"
    # Internal step playground (/playground endpoints): never enable in production (it triggers paid calls).
    playground_enabled: bool = False


settings = Settings()
