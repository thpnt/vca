"""Runs a memory's generation along the step graph. Ready steps run in parallel (asyncio); succeeded steps are
never rerun; dependents of a failed step stay `pending` while independent branches go on.

Each run is recorded in `generation_steps` (status, effective mode, input, output, error, timestamps), and outputs
are copied where the app reads them: the script on the memory, files in `memory_assets`, exercises
as a new version.

shortcut: DB writes are sync psycopg calls inside coroutines (each a few ms, they briefly block the loop);
move them to `asyncio.to_thread` if they ever slow parallel steps down.
"""

import asyncio
from uuid import UUID

from psycopg.types.json import Jsonb
from pydantic import BaseModel

from vca import db, photos, storage
from vca.generation import config, demo, steps
from vca.generation.steps import STEPS

Key = tuple[str, int]  # (step, item_index): item_index is the photo position for animations, 0 otherwise

NARRATION = ("narration", 0)
TTS = ("tts", 0)
AMBIENCE = ("ambience", 0)
EXERCISE = ("exercise", 0)
ASSEMBLY = ("assembly", 0)

# Generated files: step → (memory_assets kind, Output field holding the path, content type).
ASSETS = {
    "animation": ("animation", "clip_path", "video/mp4"),
    "tts": ("narration_audio", "audio_path", "audio/mpeg"),
    "ambience": ("ambience", "audio_path", "audio/mpeg"),
    "assembly": ("film", "film_path", "video/mp4"),
}


def graph(photo_count: int) -> dict[Key, list[Key]]:
    """Each step and the steps it waits for."""
    animations = [("animation", i) for i in range(photo_count)]
    return {
        NARRATION: [],
        **{a: [] for a in animations},
        TTS: [NARRATION],
        AMBIENCE: [NARRATION],
        EXERCISE: [NARRATION],
        ASSEMBLY: [*animations, TTS, AMBIENCE],
    }


def plan_steps(conn, memory_id: UUID, photo_count: int) -> None:
    """Creates the memory's step rows as `pending` (existing rows are kept), so progress shows every step."""
    for name, index in graph(photo_count):
        conn.execute(
            "insert into generation_steps (memory_id, step, item_index) values (%s, %s, %s) on conflict do nothing",
            (memory_id, name, index),
        )


async def generate(memory_id: UUID) -> bool:
    """Runs every step not yet succeeded. True when the film and the exercise are both done."""
    cfg = config.load()  # re-read for every job: config edits apply without restarting the worker
    memory = _load_memory(memory_id)
    memory["photos"] = await asyncio.gather(*(_normalize_photo(i, p) for i, p in enumerate(memory["photos"])))
    deps = graph(len(memory["photos"]))
    done = _succeeded_outputs(memory_id)

    tasks: dict[Key, asyncio.Task] = {}

    async def node(key: Key) -> bool:
        if not all(await asyncio.gather(*(tasks[d] for d in deps[key]))):
            return False
        if key in done:
            return True
        # Demo mode fakes every step that has a delay in `[demo]` (all but assembly).
        demo_delay = cfg["demo"].get(key[0]) if cfg["demo"]["enabled"] else None
        output = await _run_step(memory, key, _input(key, memory, done, cfg), cfg[key[0]], demo_delay)
        if output is not None:
            done[key] = output
        return output is not None

    for key in deps:
        tasks[key] = asyncio.create_task(node(key))
    await asyncio.gather(*tasks.values())
    return tasks[ASSEMBLY].result() and tasks[EXERCISE].result()


def _load_memory(memory_id: UUID) -> dict:
    with db.connection() as conn:
        memory = conn.execute(
            """select m.id, m.description, v.voice_id from memories m join voice_profiles v on v.id = m.voice_profile_id
               where m.id = %s""",
            (memory_id,),
        ).fetchone()
        assets = conn.execute(
            "select path from memory_assets where memory_id = %s and kind = 'photo' order by position",
            (memory_id,),
        ).fetchall()
    memory["photos"] = [a["path"] for a in assets]
    return memory


async def _normalize_photo(index: int, path: str) -> str:
    """Converts an uploaded photo to the pipeline's format (`vca.photos`) once: the `.jpg` path marks it done."""
    if path.endswith(".jpg"):
        return path
    (data,) = await storage.read(path)
    try:
        jpeg = await asyncio.to_thread(photos.normalize, data)
    except OSError as e:
        raise ValueError(f"La photo {index + 1} n'est pas une image lisible") from e
    new_path = f"{path}.jpg"
    await storage.write(new_path, jpeg, "image/jpeg")
    with db.connection() as conn:
        conn.execute(
            "update memory_assets set path = %s, content_type = 'image/jpeg' where path = %s", (new_path, path)
        )
    await asyncio.to_thread(storage.remove, [path])
    return new_path


def _succeeded_outputs(memory_id: UUID) -> dict[Key, BaseModel]:
    with db.connection() as conn:
        rows = conn.execute(
            "select step, item_index, output from generation_steps where memory_id = %s and status = 'succeeded'",
            (memory_id,),
        ).fetchall()
    return {(r["step"], r["item_index"]): STEPS[r["step"]].Output.model_validate(r["output"]) for r in rows}


def _input(key: Key, memory: dict, done: dict, cfg: dict) -> BaseModel:
    """Wires a step's input from the memory, earlier outputs and the config."""
    name, index = key
    photos = memory["photos"]
    Input = STEPS[name].Input

    def out(file: str) -> str:
        return storage.memory_generated(memory["id"], file)

    match name:
        case "narration":
            return Input(photo_paths=photos, description=memory["description"], prompt=cfg[name]["prompt"])
        case "animation":
            clip = out(f"animation-{index}.mp4")
            return Input(photo_path=photos[index], prompt=cfg[name]["prompt"], output_path=clip)
        case "tts":
            return Input(script=done[NARRATION].script, voice_id=memory["voice_id"], output_path=out("narration.mp3"))
        case "ambience":
            return Input(
                photo_paths=photos,
                script=done[NARRATION].script,
                prompt=cfg[name]["prompt"],
                output_path=out("ambience.mp3"),
            )
        case "exercise":
            return Input(
                photo_paths=photos,
                script=done[NARRATION].script,
                prompt=cfg[name]["prompt"],
                question_count=cfg[name]["question_count"],
            )
        case "assembly":
            return Input(
                clip_paths=[done[("animation", i)].clip_path for i in range(len(photos))],
                narration_path=done[TTS].audio_path,
                ambience_path=done[AMBIENCE].audio_path,
                output_path=out("film.mp4"),
            )
    raise ValueError(f"unknown step {name}")


async def _run_step(memory: dict, key: Key, inp: BaseModel, cfg: dict, demo_delay: float | None) -> BaseModel | None:
    name, index = key
    where = (memory["id"], name, index)
    with db.connection() as conn:
        conn.execute(
            """update generation_steps set status = 'running', mode = %s, input = %s, output = null, error = null,
                 started_at = now(), finished_at = null
               where memory_id = %s and step = %s and item_index = %s""",
            ("mock" if demo_delay is not None else steps.mode(name), Jsonb(inp.model_dump(mode="json")), *where),
        )
    try:
        if demo_delay is not None:
            output = await demo.run(name, inp, demo_delay)
        else:
            output = await STEPS[name].run(inp, cfg)
        with db.connection() as conn:
            _persist(conn, memory["id"], key, output)
            conn.execute(
                """update generation_steps set status = 'succeeded', output = %s,
                     external_request_id = coalesce(%s, external_request_id),
                     finished_at = now()
                   where memory_id = %s and step = %s and item_index = %s""",
                (Jsonb(output.model_dump(mode="json")), getattr(output, "request_id", None), *where),
            )
        return output
    except Exception as e:
        with db.connection() as conn:
            conn.execute(
                """update generation_steps set status = 'failed', error = %s, finished_at = now()
                   where memory_id = %s and step = %s and item_index = %s""",
                (str(e) or type(e).__name__, *where),
            )
        return None


def _persist(conn, memory_id: UUID, key: Key, output) -> None:
    name, index = key
    if name == "narration":
        conn.execute("update memories set script = %s where id = %s", (output.script, memory_id))
    elif name == "exercise":
        conn.execute(
            """insert into exercises (memory_id, version, content)
               select %s, coalesce(max(version), 0) + 1, %s from exercises where memory_id = %s""",
            (memory_id, Jsonb(output.exercise.model_dump()), memory_id),
        )
    elif name in ASSETS:
        kind, field, content_type = ASSETS[name]
        conn.execute(
            """insert into memory_assets (memory_id, kind, position, path, content_type) values (%s, %s, %s, %s, %s)
               on conflict (memory_id, kind, position) do update set path = excluded.path""",
            (memory_id, kind, index, getattr(output, field), content_type),
        )
