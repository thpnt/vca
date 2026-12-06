"""Accounts, patients and members."""

from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr
from supabase_auth.errors import AuthApiError

from vca import db
from vca.api.auth import UserId, require_member
from vca.supabase_admin import admin

router = APIRouter()


class Profile(BaseModel):
    id: UUID
    email: str
    display_name: str


class PatientRole(BaseModel):
    id: UUID
    display_name: str
    role: str


class Me(BaseModel):
    profile: Profile
    patients: list[PatientRole]


class Member(BaseModel):
    profile_id: UUID
    email: str
    display_name: str
    role: str
    relationship: str | None
    nickname: str | None
    about: str | None
    traits: list[str]
    portrait_url: str | None


class Patient(BaseModel):
    id: UUID
    display_name: str
    session_rhythm: str | None
    members: list[Member]


class SignupIn(BaseModel):
    email: EmailStr
    password: str
    display_name: str


class PatientIn(BaseModel):
    display_name: str


class AccountIn(BaseModel):
    email: EmailStr
    password: str


class MemberIn(BaseModel):
    email: EmailStr


def _create_auth_user(email: str, password: str, display_name: str) -> UUID:
    try:
        res = admin().auth.admin.create_user(
            {
                "email": email,
                "password": password,
                "email_confirm": True,
                "user_metadata": {"display_name": display_name},
            }
        )
    except AuthApiError as e:
        raise HTTPException(409 if e.code == "email_exists" else 400, e.message) from e
    return UUID(res.user.id)


@router.post("/signup", status_code=201)
def signup(body: SignupIn) -> None:
    # Created confirmed through the admin API: the project has no email delivery, so signUp() would block.
    _create_auth_user(body.email, body.password, body.display_name)


@router.get("/me")
def me(user_id: UserId) -> Me:
    with db.connection() as conn:
        profile = conn.execute("select id, email, display_name from profiles where id = %s", (user_id,)).fetchone()
        if profile is None:
            raise HTTPException(401, "Session invalide. Veuillez vous reconnecter.")
        patients = conn.execute(
            """select p.id, p.display_name, m.role from patient_members m
               join patients p on p.id = m.patient_id
               where m.profile_id = %s order by p.created_at""",
            (user_id,),
        ).fetchall()
    return Me(profile=profile, patients=patients)


@router.post("/patients", status_code=201)
def create_patient(body: PatientIn, user_id: UserId) -> Patient:
    with db.connection() as conn:
        patient_id = conn.execute(
            "insert into patients (display_name, created_by) values (%s, %s) returning id",
            (body.display_name, user_id),
        ).fetchone()["id"]
        conn.execute(
            "insert into patient_members (patient_id, profile_id, role) values (%s, %s, 'family')",
            (patient_id, user_id),
        )
        return _patient(conn, patient_id)


@router.get("/patients/{patient_id}")
def get_patient(patient_id: UUID, user_id: UserId) -> Patient:
    with db.connection() as conn:
        require_member(conn, user_id, patient_id)
        return _patient(conn, patient_id)


@router.post("/patients/{patient_id}/account", status_code=201)
def create_patient_account(patient_id: UUID, body: AccountIn, user_id: UserId) -> Patient:
    with db.connection() as conn:
        require_member(conn, user_id, patient_id, "family")
        if conn.execute(
            "select 1 from patient_members where patient_id = %s and role = 'patient'", (patient_id,)
        ).fetchone():
            raise HTTPException(409, "Ce patient a déjà un compte")
        name = conn.execute("select display_name from patients where id = %s", (patient_id,)).fetchone()
        account_id = _create_auth_user(body.email, body.password, name["display_name"])
        conn.execute(
            "insert into patient_members (patient_id, profile_id, role) values (%s, %s, 'patient')",
            (patient_id, account_id),
        )
        return _patient(conn, patient_id)


@router.post("/patients/{patient_id}/members", status_code=201)
def add_family_member(patient_id: UUID, body: MemberIn, user_id: UserId) -> Patient:
    with db.connection() as conn:
        require_member(conn, user_id, patient_id, "family")
        profile = conn.execute("select id from profiles where email = lower(%s)", (body.email,)).fetchone()
        if profile is None:
            raise HTTPException(404, "Aucun compte ne correspond à cet email : la personne doit d'abord s'inscrire")
        inserted = conn.execute(
            """insert into patient_members (patient_id, profile_id, role) values (%s, %s, 'family')
               on conflict do nothing""",
            (patient_id, profile["id"]),
        ).rowcount
        if not inserted:
            raise HTTPException(409, "Ce compte est déjà rattaché à ce patient")
        return _patient(conn, patient_id)


def _patient(conn, patient_id: UUID) -> Patient:
    patient = conn.execute(
        "select id, display_name, session_rhythm from patients where id = %s", (patient_id,)
    ).fetchone()
    members = conn.execute(
        """select m.profile_id, p.email, p.display_name, m.role, m.relationship, m.nickname, m.about, m.traits,
                  m.portrait_url from patient_members m
           join profiles p on p.id = m.profile_id
           where m.patient_id = %s order by m.created_at, p.display_name""",
        (patient_id,),
    ).fetchall()
    return Patient(**patient, members=members)
