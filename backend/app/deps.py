"""公共依赖：如从 JWT 解析当前用户。"""
import jwt
from fastapi import Depends, HTTPException, Request

from app.config import JWT_SECRET


def get_current_user(request: Request) -> dict:
    """从请求头 Authorization: Bearer <token> 解析 JWT，返回 payload；无效或缺失则 401。"""
    auth = request.headers.get("Authorization")
    if not auth or not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="missing token")
    token = auth.replace("Bearer ", "").strip()
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        return payload
    except Exception:
        raise HTTPException(status_code=401, detail="invalid token")


def current_user_id(payload: dict) -> str:
    """从 JWT payload 取当前用户 id。邮箱登录时 payload 中有 user_id，GitHub 登录时为 str(github_id)。"""
    if "user_id" in payload:
        return payload["user_id"]
    return (str(payload.get("github_id", "")) or payload.get("login", "") or "").strip()
