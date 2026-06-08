from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.database.connection import get_db
from backend.models import User, RefreshToken
from backend.schemas import LoginRequest, RegisterRequest, AuthResponse, TokenResponse, UserResponse, MessageResponse
from backend.utils.auth import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from datetime import datetime, timedelta
import uuid

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=AuthResponse)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        id=str(uuid.uuid4()),
        email=data.email,
        name=data.name,
        password_hash=hash_password(data.password),
        company=data.company,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    access = create_access_token({"sub": user.id})
    refresh = create_refresh_token({"sub": user.id})

    rt = RefreshToken(
        user_id=user.id,
        token=refresh,
        expires_at=datetime.utcnow() + timedelta(days=7),
    )
    db.add(rt)
    db.commit()

    return AuthResponse(
        user=UserResponse.model_validate(user),
        tokens=TokenResponse(access_token=access, refresh_token=refresh),
    )

@router.post("/login", response_model=AuthResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    access = create_access_token({"sub": user.id})
    refresh = create_refresh_token({"sub": user.id})

    rt = RefreshToken(
        user_id=user.id,
        token=refresh,
        expires_at=datetime.utcnow() + timedelta(days=7),
    )
    db.add(rt)
    db.commit()

    return AuthResponse(
        user=UserResponse.model_validate(user),
        tokens=TokenResponse(access_token=access, refresh_token=refresh),
    )

@router.post("/refresh", response_model=TokenResponse)
def refresh_token(data: dict, db: Session = Depends(get_db)):
    token = data.get("refreshToken")
    if not token:
        raise HTTPException(status_code=400, detail="Refresh token required")

    try:
        payload = decode_token(token)
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    stored = db.query(RefreshToken).filter(RefreshToken.token == token).first()
    if not stored or stored.expires_at < datetime.utcnow():
        raise HTTPException(status_code=401, detail="Token expired or revoked")

    access = create_access_token({"sub": payload["sub"]})
    new_refresh = create_refresh_token({"sub": payload["sub"]})

    db.delete(stored)
    rt = RefreshToken(
        user_id=payload["sub"],
        token=new_refresh,
        expires_at=datetime.utcnow() + timedelta(days=7),
    )
    db.add(rt)
    db.commit()

    return TokenResponse(access_token=access, refresh_token=new_refresh)

@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(data: dict):
    return MessageResponse(message="Password reset email sent (simulated)")
