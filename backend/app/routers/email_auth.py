"""Email registration, login, and password reset."""
import re
from datetime import datetime, timedelta

import jwt
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

from pydantic import BaseModel
from sqlmodel import Session

from app.config import JWT_EXPIRE_HOURS, JWT_SECRET
from app.database import engine
from app.models.user import (
    EmailLoginRequest,
    EmailRegisterRequest,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    PasswordResetVerifyRequest,
    User,
)
from app.utils.email import send_verification_email
from app.utils.password import hash_password, verify_password
from app.utils.verification_code import generate_code, verify_code

router = APIRouter(prefix="/auth", tags=["email-auth"])

RESET_TOKEN_EXPIRE_MINUTES = 15
PASSWORD_MIN_LENGTH = 8
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _email_user_id(email: str) -> str:
    return f"email:{email.lower()}"


def _make_jwt_for_email(email: str, user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email.lower(),
        "auth_method": "email",
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRE_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def _make_reset_token(email: str) -> str:
    payload = {
        "email": email.lower(),
        "purpose": "password_reset",
        "exp": datetime.utcnow() + timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def _decode_reset_token(token: str) -> dict:
    return jwt.decode(token, JWT_SECRET, algorithms=["HS256"])


class ResetConfirmBody(BaseModel):
    email: str
    reset_token: str
    new_password: str


def _validate_email(email: str) -> str:
    email = email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(400, "invalid email format")
    return email


def _validate_password(password: str) -> None:
    if len(password) < PASSWORD_MIN_LENGTH:
        raise HTTPException(400, f"password must be at least {PASSWORD_MIN_LENGTH} characters")


# ======================
# Email Registration
# ======================

@router.post("/email/register")
def email_register(body: EmailRegisterRequest):
    """邮箱 + 密码直接注册并登录，返回 JWT。"""
    email = _validate_email(body.email)
    _validate_password(body.password)

    uid = _email_user_id(email)
    pwd_hash = hash_password(body.password)
    username = email.split("@")[0]

    with Session(engine) as session:
        existing = session.get(User, uid)
        if existing:
            raise HTTPException(400, "email already registered")
        new_user = User(
            user_id=uid,
            username=username,
            email=email,
            password_hash=pwd_hash,
            file_tree="[]",
        )
        session.add(new_user)
        session.commit()

    token = _make_jwt_for_email(email, uid)
    return JSONResponse({
        "token": token,
        "user_id": uid,
        "email": email,
        "username": username,
    })


# ======================
# Email Login
# ======================

@router.post("/email/login")
def email_login(body: EmailLoginRequest):
    """邮箱 + 密码登录，返回 JWT。"""
    email = _validate_email(body.email)
    uid = _email_user_id(email)

    with Session(engine) as session:
        user = session.get(User, uid)
        if not user or not user.password_hash:
            raise HTTPException(401, "invalid email or password")
        if not verify_password(body.password, user.password_hash):
            raise HTTPException(401, "invalid email or password")

    token = _make_jwt_for_email(email, uid)
    return JSONResponse({
        "token": token,
        "user_id": uid,
        "email": email,
        "username": user.username,
    })


# ======================
# Password Reset
# ======================

@router.post("/password/reset/request")
def password_reset_request(body: PasswordResetRequest):
    """请求密码重置验证码（即使邮箱不存在也返回成功，防止枚举）。"""
    email = _validate_email(body.email)

    uid = _email_user_id(email)
    user_exists = False
    with Session(engine) as session:
        user = session.get(User, uid)
        if user and user.password_hash:
            user_exists = True

    if user_exists:
        code = generate_code(email, "reset")
        send_verification_email(email, code)

    # Always return success to prevent email enumeration
    return JSONResponse({"message": "if the email is registered, a verification code has been sent"})


@router.post("/password/reset/verify")
def password_reset_verify(body: PasswordResetVerifyRequest):
    """验证密码重置验证码，返回重置 token。"""
    email = _validate_email(body.email)

    if not verify_code(email, body.code, "reset"):
        raise HTTPException(400, "invalid or expired verification code")

    reset_token = _make_reset_token(email)
    return JSONResponse({"reset_token": reset_token})


@router.post("/password/reset/confirm")
def password_reset_confirm(body: ResetConfirmBody):
    """使用重置 token 设置新密码。"""
    _validate_password(body.new_password)

    try:
        token_payload = _decode_reset_token(body.reset_token)
    except Exception:
        raise HTTPException(400, "invalid or expired reset token")

    if token_payload.get("purpose") != "password_reset":
        raise HTTPException(400, "invalid reset token")

    token_email = token_payload.get("email", "").lower()
    if token_email != _validate_email(body.email):
        raise HTTPException(400, "email mismatch")

    uid = _email_user_id(token_email)
    pwd_hash = hash_password(body.new_password)

    with Session(engine) as session:
        user = session.get(User, uid)
        if not user:
            raise HTTPException(404, "user not found")
        user.password_hash = pwd_hash
        session.add(user)
        session.commit()

    return JSONResponse({"message": "password updated"})
