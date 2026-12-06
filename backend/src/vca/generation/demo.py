"""Demo mode (`[demo]` in generation.toml): each provider step waits its configured delay, then returns the
canned output from `config/demo/` without calling any provider, whatever the photos. Assembly still runs for real,
so the film is the demo clip looped under the demo narration and ambience."""

import asyncio

from pydantic import BaseModel

from vca import storage
from vca.exercise import Exercise
from vca.generation.config import CONFIG_FILE
from vca.generation.steps import STEPS

DEMO_DIR = CONFIG_FILE.parent / "demo"


async def run(name: str, inp: BaseModel, delay: float) -> BaseModel:
    await asyncio.sleep(delay)
    Output = STEPS[name].Output
    match name:
        case "narration":
            return Output(script=(DEMO_DIR / "script.txt").read_text().strip())
        case "exercise":
            return Output(exercise=Exercise.model_validate_json((DEMO_DIR / "exercise.json").read_bytes()))
        case "animation":
            return Output(clip_path=await _copy("clip.mp4", "video/mp4", inp.output_path))
        case "tts":
            return Output(audio_path=await _copy("narration.mp3", "audio/mpeg", inp.output_path))
        case "ambience":
            path = await _copy("ambience.mp3", "audio/mpeg", inp.output_path)
            return Output(audio_path=path, sound_prompt="démo")
    raise ValueError(f"no demo output for step {name}")


async def _copy(file: str, content_type: str, path: str) -> str:
    await storage.write(path, (DEMO_DIR / file).read_bytes(), content_type)
    return path
