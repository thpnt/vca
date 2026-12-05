from contextlib import nullcontext
from unittest.mock import Mock
from uuid import uuid4

from conftest import sign_in

from vca import db
from vca.api.auth import current_user_id
from vca.api.main import app


def test_family_creates_patient_account_and_links_another_family_member(client, signup, emails):
    alice_email, alice = signup("alice", "Alice")
    bob_email, bob = signup("bob", "Bob")

    res = client.post("/patients", json={"display_name": "Mamie Jeanne"}, headers=alice)
    assert res.status_code == 201, res.text
    patient_id = res.json()["id"]

    me = client.get("/me", headers=alice).json()
    assert me["profile"]["email"] == alice_email
    assert me["patients"] == [{"id": patient_id, "display_name": "Mamie Jeanne", "role": "family"}]

    patient_email = emails("jeanne")
    res = client.post(
        f"/patients/{patient_id}/account",
        json={"email": patient_email, "password": "jeanne-pass-123"},
        headers=alice,
    )
    assert res.status_code == 201, res.text

    jeanne = sign_in(patient_email, "jeanne-pass-123")
    assert client.get("/me", headers=jeanne).json()["patients"] == [
        {"id": patient_id, "display_name": "Mamie Jeanne", "role": "patient"}
    ]

    res = client.post(f"/patients/{patient_id}/members", json={"email": "nobody@vca-test.dev"}, headers=alice)
    assert res.status_code == 404
    assert "Aucun compte" in res.json()["detail"]

    res = client.post(f"/patients/{patient_id}/members", json={"email": bob_email}, headers=alice)
    assert res.status_code == 201, res.text
    assert client.get("/me", headers=bob).json()["patients"] == [
        {"id": patient_id, "display_name": "Mamie Jeanne", "role": "family"}
    ]

    members = client.get(f"/patients/{patient_id}", headers=bob).json()["members"]
    assert sorted((m["email"], m["role"]) for m in members) == sorted(
        [(alice_email, "family"), (bob_email, "family"), (patient_email, "patient")]
    )


def test_requests_on_a_patient_the_user_is_not_linked_to_are_refused(client, signup, emails):
    _, alice = signup("alice")
    _, mallory = signup("mallory")
    patient_id = client.post("/patients", json={"display_name": "P"}, headers=alice).json()["id"]

    assert client.get(f"/patients/{patient_id}", headers=mallory).status_code == 403
    assert (
        client.post(f"/patients/{patient_id}/members", json={"email": "x@vca-test.dev"}, headers=mallory).status_code
        == 403
    )
    res = client.post(
        f"/patients/{patient_id}/account",
        json={"email": emails("p"), "password": "p-pass-123456"},
        headers=mallory,
    )
    assert res.status_code == 403
    assert client.get("/me").status_code == 401


def test_me_rejects_a_session_without_a_profile(client, monkeypatch):
    conn = Mock()
    conn.execute.return_value.fetchone.return_value = None
    monkeypatch.setattr(db, "connection", lambda: nullcontext(conn))
    monkeypatch.setitem(app.dependency_overrides, current_user_id, uuid4)

    response = client.get("/me")

    assert response.status_code == 401
    assert response.json() == {"detail": "Session invalide. Veuillez vous reconnecter."}
