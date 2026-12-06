import subprocess

import httpx
import pytest
from conftest import sign_in
from test_voice_profiles import create_voice

from vca import db, storage
from vca.settings import settings
from vca.worker import claim_job, run_job, run_until_empty


def ffmpeg(*args: str) -> bytes:
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", *args, "pipe:1"]
    return subprocess.run(cmd, capture_output=True, check=True).stdout


@pytest.fixture(scope="module")
def photo() -> bytes:
    return ffmpeg("-f", "lavfi", "-i", "color=c=orange:s=64x48", "-frames:v", "1", "-f", "mjpeg")


@pytest.fixture(scope="module")
def recording() -> bytes:
    return ffmpeg("-f", "lavfi", "-i", "sine=frequency=330:duration=2", "-c:a", "libopus", "-f", "webm")


@pytest.fixture
def family(client, signup, recording):
    """A family member with a patient and a voice profile: (headers, patient_id, voice_profile_id)."""
    _, alice = signup("alice", "Alice")
    patient_id = client.post("/patients", json={"display_name": "Mamie"}, headers=alice).json()["id"]
    voice_id = create_voice(client, alice, recording).json()["id"]
    return alice, patient_id, voice_id


DESCRIPTION = (
    "L'été 1978 à Biarritz, avec Paul. Nous avions loué une petite maison près de la Grande Plage, "
    "les enfants passaient leurs journées dans les vagues "
    "et le soir nous mangions des glaces sur le port en regardant les bateaux."
)


def create_memory(client, family, photos: int = 2, description: str = DESCRIPTION):
    headers, patient_id, voice_id = family
    body = {"title": "Vacances à Biarritz", "voice_profile_id": voice_id, "photos": ["image/jpeg"] * photos}
    body["description"] = description
    return client.post(f"/patients/{patient_id}/memories", json=body, headers=headers)


def upload(res, photo: bytes, skip: int | None = None):
    for u in res.json()["uploads"]:
        if u["position"] != skip:
            httpx.put(u["signed_url"], content=photo, headers={"content-type": "image/jpeg"}).raise_for_status()


def test_an_unreadable_photo_fails_the_generation_with_a_clear_error(client, family):
    headers, _, _ = family
    res = create_memory(client, family, photos=1)
    memory_id = res.json()["memory"]["id"]
    upload(res, b"not an image")
    assert client.post(f"/memories/{memory_id}/generate", headers=headers).status_code == 202
    run_until_empty(memory_id)
    state = client.get(f"/memories/{memory_id}/generation", headers=headers).json()
    assert state["status"] == "failed"
    assert state["job"]["error"] == "La photo 1 n'est pas une image lisible"


def test_family_member_creates_generates_previews_and_publishes_a_memory(client, family, emails, photo):
    headers, patient_id, _ = family
    res = create_memory(client, family, photos=2)
    assert res.status_code == 201, res.text
    memory_id = res.json()["memory"]["id"]
    assert res.json()["memory"]["status"] == "draft"
    upload(res, photo)
    res = client.post(f"/memories/{memory_id}/publish", headers=headers)
    assert res.status_code == 409, "a draft cannot be published"

    first = client.post(f"/memories/{memory_id}/generate", headers=headers)
    assert first.status_code == 202, first.text
    assert first.json()["status"] == "generating"
    again = client.post(f"/memories/{memory_id}/generate", headers=headers)
    assert again.json()["job"]["id"] == first.json()["job"]["id"]

    run_until_empty(memory_id)

    state = client.get(f"/memories/{memory_id}/generation", headers=headers).json()
    assert state["status"] == "ready", state
    assert state["job"]["status"] == "succeeded"
    steps = {(s["step"], s["item_index"]): s for s in state["steps"]}
    assert set(steps) == {
        ("narration", 0), ("animation", 0), ("animation", 1),
        ("tts", 0), ("ambience", 0), ("exercise", 0), ("assembly", 0),
    }  # fmt: skip
    assert all(s["status"] == "succeeded" for s in steps.values())
    assert steps[("narration", 0)]["mode"] == "mock"
    # Graph order: the audio and the exercise wait for the script, assembly for every animation and the audio.
    for k in [("tts", 0), ("ambience", 0), ("exercise", 0)]:
        assert steps[k]["started_at"] >= steps[("narration", 0)]["finished_at"], k
    assert steps[("assembly", 0)]["started_at"] >= max(
        steps[k]["finished_at"] for k in [("animation", 0), ("animation", 1), ("tts", 0), ("ambience", 0)]
    )
    # Independent branches run in parallel: the animations overlap the narration.
    assert steps[("animation", 0)]["started_at"] < steps[("narration", 0)]["finished_at"]

    memory = client.get(f"/memories/{memory_id}", headers=headers).json()
    assert memory["description"] == DESCRIPTION and memory["script"]

    film = storage.download(f"memories/{memory_id}/generated/film.mp4")
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", "-"],
        input=film,
        capture_output=True,
        check=True,
    )
    assert set(probe.stdout.decode().split()) == {"video", "audio"}

    # Preview: the film through a signed URL, the script, the questions with their right answers.
    assert memory["film_url"] and "token=" in memory["film_url"]
    assert httpx.get(memory["film_url"]).content == film
    assert len(memory["exercise"]["questions"]) == 3
    assert all(q["answer_id"] for q in memory["exercise"]["questions"])

    # The patient's library only holds published memories; the family's holds them all.
    patient_email = emails("patient")
    account = {"email": patient_email, "password": "p-pass-123456"}
    client.post(f"/patients/{patient_id}/account", json=account, headers=headers)
    patient = sign_in(patient_email, "p-pass-123456")
    library = client.get(f"/patients/{patient_id}/memories", headers=headers).json()
    assert [(m["id"], m["status"]) for m in library] == [(memory_id, "ready")]
    assert client.get(f"/patients/{patient_id}/memories", headers=patient).json() == []
    assert client.get(f"/memories/{memory_id}", headers=patient).status_code == 404
    assert client.post(f"/memories/{memory_id}/sessions", headers=patient).status_code == 404

    published = client.post(f"/memories/{memory_id}/publish", headers=headers)
    assert published.status_code == 200, published.text
    assert published.json()["status"] == "published" and published.json()["published_at"]
    assert [m["id"] for m in client.get(f"/patients/{patient_id}/memories", headers=patient).json()] == [memory_id]
    assert client.post(f"/memories/{memory_id}/publish", headers=headers).status_code == 409
    assert client.post(f"/memories/{memory_id}/publish", headers=patient).status_code == 403

    # A premiere is immediately visible to its family, and unlocks for the patient at publication time.
    with db.connection() as conn:
        conn.execute("update memories set published_at = now() + interval '1 day' where id = %s", (memory_id,))
    assert client.get(f"/patients/{patient_id}/memories", headers=patient).json() == []
    assert client.get(f"/memories/{memory_id}", headers=headers).status_code == 200
    assert client.get(f"/memories/{memory_id}", headers=patient).status_code == 404
    assert client.post(f"/memories/{memory_id}/sessions", headers=patient).status_code == 404
    with db.connection() as conn:
        conn.execute("update memories set published_at = now() where id = %s", (memory_id,))

    # A published memory never changes: it cannot be generated again.
    res = client.post(f"/memories/{memory_id}/generate", headers=headers)
    assert res.status_code == 409
    state = client.get(f"/memories/{memory_id}/generation", headers=headers).json()
    assert state["status"] == "published" and state["job"]["id"] == first.json()["job"]["id"]

    # The patient sees the memory's photo, watches the film, and never gets the right answers up front.
    (item,) = client.get(f"/patients/{patient_id}/memories", headers=patient).json()
    assert httpx.get(item["cover_url"]).content.startswith(b"\xff\xd8\xff"), "converted to the pipeline's JPEG"
    assert (item["author_name"], item["session_count"]) == ("Alice", 0), "not opened yet"
    detail = client.get(f"/memories/{memory_id}", headers=patient).json()
    assert (detail["author_name"], detail["narrator_name"]) == ("Alice", "Alice")
    assert httpx.get(detail["film_url"]).content == film
    assert detail["exercise"] is None
    assert client.post(f"/memories/{memory_id}/sessions", headers=headers).status_code == 403

    res = client.post(f"/memories/{memory_id}/sessions", headers=patient)
    assert res.status_code == 201, res.text
    assert "answer_id" not in res.text
    session = res.json()
    assert (session["status"], session["question_count"], session["score"]) == ("in_progress", 3, None)
    right = {q["id"]: q["answer_id"] for q in memory["exercise"]["questions"]}
    questions = session["exercise"]["questions"]
    assert [q["id"] for q in questions] == list(right)

    # One question at a time: the first answer is wrong, the others right.
    for i, q in enumerate(questions):
        wrong = next(o["id"] for o in q["options"] if o["id"] != right[q["id"]])
        answer = {"question_id": q["id"], "option_id": right[q["id"]] if i else wrong, "response_ms": 1200 + i}
        res = client.post(f"/sessions/{session['id']}/answers", json=answer, headers=patient)
        assert res.status_code == 200, res.text
        assert (res.json()["correct"], res.json()["answer_id"]) == (i > 0, right[q["id"]])
        again = client.post(f"/sessions/{session['id']}/answers", json=answer, headers=patient)
        assert again.status_code == 409, "one try per question" if i < 2 else "the session is over"
    done = res.json()["session"]
    assert (done["status"], done["score"]) == ("completed", 2) and done["finished_at"]

    # Redo, then "Quitter" abandons the session.
    redo = client.post(f"/memories/{memory_id}/sessions", headers=patient).json()
    assert redo["id"] != session["id"]
    res = client.post(f"/sessions/{redo['id']}/quit", headers=patient)
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "abandoned" and res.json()["score"] is None
    late = {"question_id": questions[0]["id"], "option_id": right[questions[0]["id"]], "response_ms": 900}
    assert client.post(f"/sessions/{redo['id']}/answers", json=late, headers=patient).status_code == 409

    # A session left in progress for over an hour reads as abandoned; a recent one stays in progress.
    stale = client.post(f"/memories/{memory_id}/sessions", headers=patient).json()
    fresh = client.post(f"/memories/{memory_id}/sessions", headers=patient).json()
    with db.connection() as conn:
        conn.execute(
            "update exercise_sessions set started_at = now() - interval '61 minutes' where id = %s", (stale["id"],)
        )
    assert client.post(f"/sessions/{stale['id']}/answers", json=late, headers=patient).status_code == 409

    # Dashboard: the family reads every session of the patient with its answers and the memory title.
    res = client.get(f"/patients/{patient_id}/sessions", headers=headers)
    assert res.status_code == 200, res.text
    sessions = {s["id"]: s for s in res.json()}
    assert (sessions[session["id"]]["status"], sessions[session["id"]]["score"]) == ("completed", 2)
    assert sessions[session["id"]]["memory_title"] == "Vacances à Biarritz"
    answers = sessions[session["id"]]["answers"]
    assert sorted(a["response_ms"] for a in answers) == [1200, 1201, 1202]
    assert [a["correct"] for a in answers].count(True) == 2
    questions = {q["id"]: q for q in memory["exercise"]["questions"]}
    assert all(a["prompt"] == questions[a["question_id"]]["prompt"] for a in answers)
    assert all(not a["with_hint"] and a["category"] == questions[a["question_id"]].get("category") for a in answers)
    texts = {(q["id"], o["id"]): o["text"] for q in memory["exercise"]["questions"] for o in q["options"]}
    assert all(a["answer_text"] == texts[a["question_id"], right[a["question_id"]]] for a in answers)
    assert [sessions[s["id"]]["status"] for s in (redo, stale, fresh)] == ["abandoned", "abandoned", "in_progress"]
    assert client.get(f"/patients/{patient_id}/sessions", headers=patient).status_code == 403
    assert client.get(f"/patients/{patient_id}/memories", headers=patient).json()[0]["session_count"] == 4


def test_a_failed_step_is_retried_then_relaunching_only_reruns_unfinished_steps(client, family, photo, monkeypatch):
    headers = family[0]
    res = create_memory(client, family, photos=1)
    memory_id = res.json()["memory"]["id"]
    upload(res, photo)
    monkeypatch.setattr(settings, "mock_fail", ["exercise.json"])

    first = client.post(f"/memories/{memory_id}/generate", headers=headers).json()
    run_until_empty(memory_id)

    state = client.get(f"/memories/{memory_id}/generation", headers=headers).json()
    assert state["status"] == "failed"
    assert state["job"]["status"] == "failed"
    steps = {s["step"]: s for s in state["steps"]}
    assert steps["exercise"]["status"] == "failed"
    assert "3 tentatives" in steps["exercise"]["error"]
    # The film branch does not depend on the exercise: it still goes to the end.
    assert steps["assembly"]["status"] == "succeeded"

    monkeypatch.setattr(settings, "mock_fail", [])
    second = client.post(f"/memories/{memory_id}/generate", headers=headers).json()
    assert second["job"]["id"] != first["job"]["id"]
    run_until_empty(memory_id)

    state = client.get(f"/memories/{memory_id}/generation", headers=headers).json()
    assert state["status"] == "ready"
    rerun = {s["step"]: s for s in state["steps"]}
    assert rerun["exercise"]["status"] == "succeeded"
    for name, step in steps.items():
        if name != "exercise":
            assert rerun[name]["started_at"] == step["started_at"], name


def test_a_job_whose_worker_died_is_taken_over_once_its_lease_expires(client, family, photo):
    headers = family[0]
    res = create_memory(client, family, photos=1)
    memory_id = res.json()["memory"]["id"]
    upload(res, photo)
    client.post(f"/memories/{memory_id}/generate", headers=headers)
    # A worker claimed the job, started the narration, then crashed.
    with db.connection() as conn:
        conn.execute(
            "update generation_jobs set status = 'running', locked_until = now() + interval '1 minute' "
            "where memory_id = %s",
            (memory_id,),
        )
        conn.execute(
            "update generation_steps set status = 'running', external_request_id = 'req-1' "
            "where memory_id = %s and step = 'narration'",
            (memory_id,),
        )

    assert claim_job(memory_id) is None  # lease still held

    with db.connection() as conn:
        conn.execute(
            "update generation_jobs set locked_until = now() - interval '1 second' where memory_id = %s", (memory_id,)
        )
    job = claim_job(memory_id)
    assert job is not None
    run_job(job)

    state = client.get(f"/memories/{memory_id}/generation", headers=headers).json()
    assert state["status"] == "ready"
    assert all(s["status"] == "succeeded" for s in state["steps"])


def test_a_memory_needs_one_to_five_photos_and_a_description(client, family, photo):
    for photos in (0, 6):
        res = create_memory(client, family, photos=photos)
        assert res.status_code == 400
        assert "photo" in res.json()["detail"]
    for description in ("  ", "Biarritz, 1978." + " " * 300):
        res = create_memory(client, family, description=description)
        assert res.status_code == 400
        assert "description" in res.json()["detail"]

    res = create_memory(client, family)
    upload(res, photo, skip=1)
    res = client.post(f"/memories/{res.json()['memory']['id']}/generate", headers=family[0])
    assert res.status_code == 400
    assert "photo" in res.json()["detail"]


def test_only_family_members_of_the_patient_can_create_or_read_a_memory(client, family, signup, recording):
    _, carol = signup("carol")
    headers, patient_id, voice_id = family
    res = client.post(
        f"/patients/{patient_id}/memories",
        json={"title": "x", "voice_profile_id": voice_id, "photos": ["image/jpeg"], "description": DESCRIPTION},
        headers=carol,
    )
    assert res.status_code == 403
    memory_id = create_memory(client, family).json()["memory"]["id"]
    assert client.get(f"/memories/{memory_id}/generation", headers=carol).status_code == 403
    assert client.get(f"/patients/{patient_id}/sessions", headers=carol).status_code == 403

    # Carol's voice cannot narrate a memory of a patient she is not linked to.
    carol_voice = create_voice(client, carol, recording).json()["id"]
    res = create_memory(client, (headers, patient_id, carol_voice))
    assert res.status_code == 400
    assert "profil vocal" in res.json()["detail"]


def test_demo_mode_returns_the_canned_outputs_and_still_assembles_the_film(client, family, photo, monkeypatch):
    from vca.generation import config, demo

    load = config.load

    def demo_config():
        cfg = load()
        cfg["demo"] = {"enabled": True, **dict.fromkeys(["narration", "animation", "tts", "ambience", "exercise"], 0)}
        return cfg

    monkeypatch.setattr(config, "load", demo_config)
    headers = family[0]
    res = create_memory(client, family, photos=1)
    memory_id = res.json()["memory"]["id"]
    upload(res, photo)
    client.post(f"/memories/{memory_id}/generate", headers=headers)
    run_until_empty(memory_id)

    assert client.get(f"/memories/{memory_id}/generation", headers=headers).json()["status"] == "ready"
    memory = client.get(f"/memories/{memory_id}", headers=headers).json()
    assert memory["script"] == (demo.DEMO_DIR / "script.txt").read_text().strip()
    clip = storage.download(f"memories/{memory_id}/generated/animation-0.mp4")
    assert clip == (demo.DEMO_DIR / "clip.mp4").read_bytes()
    film = storage.download(f"memories/{memory_id}/generated/film.mp4")
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", "-"],
        input=film, capture_output=True, check=True,
    )  # fmt: skip
    assert set(probe.stdout.decode().split()) == {"video", "audio"}


def test_a_family_member_deletes_a_memory_with_its_files_but_not_while_generating(client, family, photo):
    headers = family[0]
    res = create_memory(client, family, photos=1)
    memory_id = res.json()["memory"]["id"]
    upload(res, photo)
    client.post(f"/memories/{memory_id}/generate", headers=headers)
    assert client.delete(f"/memories/{memory_id}", headers=headers).status_code == 409
    run_until_empty(memory_id)
    with db.connection() as conn:
        paths = [r["path"] for r in conn.execute("select path from memory_assets where memory_id = %s", (memory_id,))]
    assert paths and all(storage.exists(p) for p in paths)

    assert client.delete(f"/memories/{memory_id}", headers=headers).status_code == 204
    assert client.get(f"/memories/{memory_id}", headers=headers).status_code == 404
    assert not any(storage.exists(p) for p in paths)
