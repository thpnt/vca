"""Who is calling, and may they touch this patient?"""

from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from vca.settings import settings

# Supabase signs access tokens with an asymmetric key published as JWKS (keys are cached by the client).
_jwks = jwt.PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json")
_bearer = HTTPBearer(auto_error=False)


def current_user_id(creds: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]) -> UUID:
    if creds is None:
        raise HTTPException(401, "Non authentifié")
    try:
        key = _jwks.get_signing_key_from_jwt(creds.credentials)
        claims = jwt.decode(creds.credentials, key, algorithms=["ES256", "RS256"], audience="authenticated")
    except jwt.PyJWTError as e:
        raise HTTPException(401, "Jeton invalide") from e
    return UUID(claims["sub"])


UserId = Annotated[UUID, Depends(current_user_id)]


def require_member(conn, user_id: UUID, patient_id: UUID, *roles: str) -> str:
    """Returns the user's role for the patient; 403 if not a member or not in `roles` (when given)."""
    row = conn.execute(
        "select role from patient_members where patient_id = %s and profile_id = %s", (patient_id, user_id)
    ).fetchone()
    if row is None or (roles and row["role"] not in roles):
        raise HTTPException(403, "Accès refusé à ce patient")
    return row["role"]
