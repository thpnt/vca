"""Step services. Each module exposes `Input`, `Output` (Pydantic), `PROVIDERS` and `async run(inp, cfg) -> Output`,
where `cfg` is the step's table from `generation.config.load()`. They read and write Storage paths only: no database,
so the worker and the playground can call them alike."""

from types import ModuleType

from vca.generation.steps import ambience, animation, assembly, exercise, narration, transcription, tts
from vca.settings import settings

STEPS: dict[str, ModuleType] = {
    "transcription": transcription,
    "narration": narration,
    "animation": animation,
    "tts": tts,
    "ambience": ambience,
    "exercise": exercise,
    "assembly": assembly,
}


def mode(step: str) -> str | None:
    """Effective provider mode of a step right now: live if any of its providers is live; None for local steps."""
    modes = [getattr(settings, f"{p}_mode") for p in STEPS[step].PROVIDERS]
    if not modes:
        return None
    return "live" if "live" in modes else "mock"
