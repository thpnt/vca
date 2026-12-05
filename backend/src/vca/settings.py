from pathlib import Path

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


settings = Settings()
