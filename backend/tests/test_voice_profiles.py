import subprocess

import pytest

from vca.settings import settings


@pytest.fixture(scope="module")
def sample() -> bytes:
    """A short webm/opus clip, like the browser's MediaRecorder produces."""
    return subprocess.run(
        ["ffmpeg", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-c:a", "libopus", "-f", "webm", "pipe:1"],
        capture_output=True,
        check=True,
    ).stdout


def create_voice(client, headers, sample, consent="true", name="Ma voix"):
    return client.post(
        "/voice-profiles",
        data={"name": name, "consent": consent},
        files={"sample": ("sample.webm", sample, "audio/webm")},
        headers=headers,
    )


def test_family_member_clones_voice_in_mock_mode_and_it_is_usable_for_the_patient(client, signup, sample):
    _, alice = signup("alice", "Alice")
    patient_id = client.post("/patients", json={"display_name": "Mamie"}, headers=alice).json()["id"]
    consent_text = client.get("/voice-profiles/consent", headers=alice).json()["text"]

    res = create_voice(client, alice, sample)
    assert res.status_code == 201, res.text
    profile = res.json()
    assert profile["voice_id"] == settings.elevenlabs_mock_voice_id
    assert profile["mode"] == "mock"
    assert profile["consent_text"] == consent_text
    assert profile["owner_name"] == "Alice"

    assert client.get(f"/patients/{patient_id}/voice-profiles", headers=alice).json() == [profile]


def test_cloning_without_consent_is_refused_and_creates_nothing(client, signup, sample):
    _, alice = signup("alice")
    patient_id = client.post("/patients", json={"display_name": "P"}, headers=alice).json()["id"]

    res = create_voice(client, alice, sample, consent="false")
    assert res.status_code == 400
    assert "consentement" in res.json()["detail"]
    assert client.get(f"/patients/{patient_id}/voice-profiles", headers=alice).json() == []


def test_an_unreadable_sample_is_refused(client, signup):
    _, alice = signup("alice")
    res = create_voice(client, alice, b"not audio")
    assert res.status_code == 400
    assert "illisible" in res.json()["detail"]


def test_patient_voice_list_only_contains_family_members_linked_to_that_patient(client, signup, sample):
    _, alice = signup("alice", "Alice")
    bob_email, bob = signup("bob", "Bob")
    _, carol = signup("carol", "Carol")
    patient_id = client.post("/patients", json={"display_name": "Mamie"}, headers=alice).json()["id"]
    client.post("/patients", json={"display_name": "Autre"}, headers=carol)
    client.post(f"/patients/{patient_id}/members", json={"email": bob_email}, headers=alice)

    for headers, name in [(alice, "Voix d'Alice"), (bob, "Voix de Bob"), (carol, "Voix de Carol")]:
        assert create_voice(client, headers, sample, name=name).status_code == 201

    expected = [("Alice", "Voix d'Alice"), ("Bob", "Voix de Bob")]
    for headers in (alice, bob):
        voices = client.get(f"/patients/{patient_id}/voice-profiles", headers=headers).json()
        assert sorted((v["owner_name"], v["name"]) for v in voices) == expected
    assert client.get(f"/patients/{patient_id}/voice-profiles", headers=carol).status_code == 403
