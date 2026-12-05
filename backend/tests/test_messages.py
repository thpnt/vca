import subprocess
import uuid

import httpx
import pytest
from conftest import sign_in


@pytest.fixture(scope="module")
def voice() -> bytes:
    return subprocess.run(
        ["ffmpeg", "-f", "lavfi", "-i", "sine=frequency=220:duration=2", "-c:a", "libopus", "-f", "webm", "pipe:1"],
        capture_output=True,
        check=True,
    ).stdout


@pytest.fixture
def patient(client, signup, emails):
    """A family member and the patient's own account: (family headers, patient headers, patient_id)."""
    _, alice = signup("alice", "Alice")
    patient_id = client.post("/patients", json={"display_name": "Mamie"}, headers=alice).json()["id"]
    email = emails("patient")
    client.post(f"/patients/{patient_id}/account", json={"email": email, "password": "p-pass-123456"}, headers=alice)
    return alice, sign_in(email, "p-pass-123456"), patient_id


def send(client, headers, patient_id, kind, audio=None, memory_id=None):
    data = {"kind": kind} | ({"memory_id": memory_id} if memory_id else {})
    files = {"audio": ("message.webm", audio, "audio/webm")} if audio else None
    return client.post(f"/patients/{patient_id}/messages", data=data, files=files, headers=headers)


def test_the_patient_sends_a_bisou_and_a_voice_message_that_the_family_reads(client, patient, voice):
    family, me, patient_id = patient
    bisou = send(client, me, patient_id, "bisou")
    assert bisou.status_code == 201, bisou.text
    assert (bisou.json()["kind"], bisou.json()["audio_url"]) == ("bisou", None)
    spoken = send(client, me, patient_id, "voice", voice)
    assert spoken.status_code == 201, spoken.text

    res = client.get(f"/patients/{patient_id}/messages", headers=family)
    assert res.status_code == 200, res.text
    assert [m["kind"] for m in res.json()] == ["voice", "bisou"], "newest first"
    audio = httpx.get(res.json()[0]["audio_url"])
    assert audio.status_code == 200 and audio.content[:3] in (b"ID3", b"\xff\xfb", b"\xff\xf3")


def test_messages_go_only_from_the_patient_to_the_family(client, patient, voice):
    family, me, patient_id = patient
    assert send(client, family, patient_id, "bisou").status_code == 403
    assert client.get(f"/patients/{patient_id}/messages", headers=me).status_code == 403
    assert send(client, me, patient_id, "voice").status_code == 400, "a voice message needs a recording"
    assert send(client, me, patient_id, "bisou", voice).status_code == 400, "a bisou carries no recording"
    assert send(client, me, patient_id, "voice", b"not audio").status_code == 400
    assert send(client, me, patient_id, "bisou", memory_id=str(uuid.uuid4())).status_code == 400
    assert client.get(f"/patients/{patient_id}/messages", headers=family).json() == []
