"""Verification code store: in-memory dict with 5-minute expiry."""
import random
from datetime import datetime, timedelta

# { email: {"code": "123456", "expires_at": datetime, "purpose": "register"|"reset"} }
_codes: dict[str, dict] = {}

CODE_EXPIRE_MINUTES = 5


def generate_code(email: str, purpose: str) -> str:
    cleanup_expired()
    code = f"{random.randint(100000, 999999)}"
    _codes[email.lower()] = {
        "code": code,
        "expires_at": datetime.utcnow() + timedelta(minutes=CODE_EXPIRE_MINUTES),
        "purpose": purpose,
    }
    return code


def verify_code(email: str, code: str, purpose: str) -> bool:
    email = email.lower()
    entry = _codes.get(email)
    if not entry:
        return False
    if entry["purpose"] != purpose:
        return False
    if datetime.utcnow() > entry["expires_at"]:
        _codes.pop(email, None)
        return False
    if entry["code"] != code:
        return False
    _codes.pop(email, None)  # one-time use
    return True


def cleanup_expired():
    now = datetime.utcnow()
    expired = [e for e, v in _codes.items() if now > v["expires_at"]]
    for e in expired:
        _codes.pop(e, None)
