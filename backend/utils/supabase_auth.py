"""Verify Supabase Auth access tokens and expose the current user to routes.

Supabase projects sign access tokens in one of two ways:
  * Legacy projects: symmetric HS256 using the project JWT secret.
  * Newer projects: asymmetric ES256/RS256 using rotating signing keys,
    published at {SUPABASE_URL}/auth/v1/.well-known/jwks.json

We detect the algorithm from the token header and verify accordingly, so the
backend works regardless of which signing scheme the project uses. We never
issue our own tokens — Supabase owns auth.
"""
from dataclasses import dataclass
from typing import Optional

import jwt
from jwt import PyJWKClient
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.config.settings import settings

_bearer = HTTPBearer(auto_error=True)

# PyJWKClient fetches and caches the project's public keys (JWKS).
_jwks_client: Optional[PyJWKClient] = None


def _get_jwks_client() -> Optional[PyJWKClient]:
    global _jwks_client
    if _jwks_client is None and settings.SUPABASE_URL:
        url = settings.SUPABASE_URL.rstrip("/") + "/auth/v1/.well-known/jwks.json"
        _jwks_client = PyJWKClient(url)
    return _jwks_client


@dataclass
class CurrentUser:
    id: str
    email: Optional[str] = None


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> CurrentUser:
    token = credentials.credentials

    try:
        alg = jwt.get_unverified_header(token).get("alg", "")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid authentication token")

    decode_kwargs = dict(
        audience=settings.SUPABASE_JWT_AUDIENCE,
        options={"verify_aud": True},
    )

    try:
        if alg == "HS256":
            if not settings.SUPABASE_JWT_SECRET:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="SUPABASE_JWT_SECRET is not configured on the server.",
                )
            payload = jwt.decode(
                token, settings.SUPABASE_JWT_SECRET, algorithms=["HS256"], **decode_kwargs
            )
        else:
            client = _get_jwks_client()
            if client is None:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="SUPABASE_URL is not configured for JWKS verification.",
                )
            signing_key = client.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token, signing_key.key, algorithms=["ES256", "RS256"], **decode_kwargs
            )
    except HTTPException:
        raise
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid authentication token")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token missing subject claim")

    return CurrentUser(id=user_id, email=payload.get("email"))
