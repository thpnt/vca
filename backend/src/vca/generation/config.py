"""Generation config (`backend/config/generation.toml`) and its Markdown prompts."""

import tomllib
from pathlib import Path

CONFIG_FILE = Path(__file__).resolve().parents[3] / "config" / "generation.toml"


def load() -> dict[str, dict]:
    """Reads the config fresh (call once per job). Each step's `prompt` path is replaced by the file's text."""
    config = tomllib.loads(CONFIG_FILE.read_text())
    for step in config.values():
        if "prompt" in step:
            step["prompt"] = (CONFIG_FILE.parent / step["prompt"]).read_text()
    return config
