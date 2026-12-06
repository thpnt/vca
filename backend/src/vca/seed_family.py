"""Family memberships and fictional recorded voices for Claire Martin's circle."""

from datetime import datetime
from secrets import token_urlsafe
from uuid import UUID

from psycopg import Connection

from vca.api.accounts import _create_auth_user
from vca.settings import settings

# name, fixture key, relationship. Only the five pictured relatives have a portrait.
RELATIVES = [
    ("Léa", "lea", "Petite-fille"),
    ("Marc", "marc", "Son fils"),
    ("Selma", "selma", "Sa fille"),
    ("Tom", "tom", "Petit-fils"),
    ("Inès", "ines", "Petite-fille"),
    ("Hélène", "helene", "Sa fille"),
    ("Paul", "paul", "Son fils"),
    ("Louise", "louise", "Sa sœur"),
    ("Louis", "louis", "Son neveu"),
]
PORTRAITS = {"lea", "marc", "selma", "tom", "ines"}
RECORDINGS = PORTRAITS | {"helene"}
EXTRA_EMAILS = [f"demo-{key}@vca-demo.dev" for _, key, _ in RELATIVES if key != "lea"]


def seed_family(
    conn: Connection, patient_id: UUID, family_id: UUID, patient_account_id: UUID, recorded_at: datetime
) -> tuple[dict[str, UUID], dict[str, UUID]]:
    """Attach the family to this patient and return the author and voice IDs by first name."""
    conn.execute(
        """insert into patient_members (patient_id, profile_id, role, nickname, portrait_url)
           values (%s, %s, 'patient', 'Mamie', '/memoire/jeanne.webp')
           on conflict (patient_id, profile_id) do update
           set nickname = excluded.nickname, portrait_url = excluded.portrait_url""",
        (patient_id, patient_account_id),
    )
    members, voices = {}, {}
    for name, key, relationship in RELATIVES:
        member_id = family_id
        if key != "lea":
            email = f"demo-{key}@vca-demo.dev"
            existing = conn.execute("select id from profiles where email = %s", (email,)).fetchone()
            member_id = existing["id"] if existing else _create_auth_user(email, token_urlsafe(32), f"{name} Martin")
        members[name] = member_id
        conn.execute(
            """insert into patient_members (patient_id, profile_id, role, relationship, nickname, about, traits,
                                           portrait_url)
               values (%s, %s, 'family', %s, %s, %s, %s, %s)
               on conflict (patient_id, profile_id) do update set relationship = excluded.relationship,
                 nickname = excluded.nickname, about = excluded.about, traits = excluded.traits,
                 portrait_url = excluded.portrait_url""",
            (
                patient_id,
                member_id,
                relationship,
                "ma puce" if key == "lea" else name,
                "24 ans, à Lille" if key == "lea" else None,
                ["Douce", "Rieuse", "Parle vite", "Accent du Nord", "Rit avant de parler"] if key == "lea" else [],
                f"/memoire/{key}.webp" if key in PORTRAITS else None,
            ),
        )
        if key in RECORDINGS:
            voice_name = f"Voix d’{name}" if name == "Inès" else f"Voix de {name}"
            voices[name] = conn.execute(
                """insert into voice_profiles (profile_id, name, voice_id, consent_text, consented_at, created_at,
                                              mode, preview_url)
                   values (%s, %s, %s, 'Voix synthétique de démonstration.', %s, %s, 'mock', %s) returning id""",
                (
                    member_id,
                    voice_name,
                    settings.elevenlabs_mock_voice_id,
                    recorded_at,
                    recorded_at,
                    f"/memoire/voix/{key}.mp3",
                ),
            ).fetchone()["id"]
    return members, voices
