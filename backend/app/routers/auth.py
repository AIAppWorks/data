"""
GitHub OAuth 2.0 登录示例
/api/auth/github   -> 跳转 GitHub
/api/auth/callback -> 处理回调
/api/auth/me       -> 返回当前用户
"""

import json
import secrets
import urllib.parse
import urllib.request
from datetime import datetime, timedelta

import jwt
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse

from sqlmodel import Session

from app.config import (
    GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET,
    JWT_EXPIRE_HOURS,
    JWT_SECRET,
    REDIRECT_AFTER_LOGIN,
    SITE_URL,
)
from app.database import engine
from app.models.user import User

router = APIRouter(prefix="/auth", tags=["auth"])

GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token"
GITHUB_USER_URL = "https://api.github.com/user"

CALLBACK_PATH = "/api/auth/callback"


def redirect_uri() -> str:
    return f"{SITE_URL.rstrip('/')}{CALLBACK_PATH}"


# ======================
# Step 1: 跳转 GitHub
# ======================

@router.get("/github")
def auth_github():

    state = secrets.token_urlsafe(16)

    params = {
        "client_id": GITHUB_CLIENT_ID,
        "redirect_uri": redirect_uri(),
        "scope": "read:user user:email",
        "state": state,
    }

    url = f"{GITHUB_AUTHORIZE_URL}?{urllib.parse.urlencode(params)}"

    return RedirectResponse(url=url)


# ======================
# Step 2: GitHub 回调
# ======================

@router.get("/callback")
def github_callback(code: str | None = None):

    if not code:
        raise HTTPException(400, "missing code")

    # 用 code 换 token
    data = urllib.parse.urlencode({
        "client_id": GITHUB_CLIENT_ID,
        "client_secret": GITHUB_CLIENT_SECRET,
        "code": code,
        "redirect_uri": redirect_uri(),
    }).encode()

    req = urllib.request.Request(
        GITHUB_TOKEN_URL,
        data=data,
        headers={"Accept": "application/json"},
        method="POST",
    )

    with urllib.request.urlopen(req) as resp:
        token_data = json.loads(resp.read().decode())

    access_token = token_data.get("access_token")

    if not access_token:
        raise HTTPException(400, "failed to get access_token")

    # ======================
    # Step 3: 获取 GitHub 用户
    # ======================

    user_req = urllib.request.Request(
        GITHUB_USER_URL,
        headers={
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/json",
            "User-Agent": "datadeepinsight",
        },
    )

    with urllib.request.urlopen(user_req) as resp:
        user = json.loads(resp.read().decode())

    github_id = user.get("id")
    login = user.get("login")
    name = user.get("name") or login
    avatar = user.get("avatar_url")
    html_url = user.get("html_url")

    uid = str(github_id)  # users 表 user_id 使用 github_id

    # ======================
    # Step 3.5: 写入/更新 users 表（user_id = github_id，保存 html_url）
    # ======================
    with Session(engine) as session:
        existing = session.get(User, uid)
        print(f"GitHub 用户登录: {login} (ID: {github_id}), 数据库中已有用户: {bool(existing)}", {name}, {html_url})        
        if existing:
            existing.username = login
            existing.avatar = avatar
            existing.github_id = github_id
            existing.html_url = html_url
            session.add(existing)
        else:
            new_user = User(
                user_id=uid,
                username=login,
                file_tree="[]",
                avatar=avatar,
                github_id=github_id,
                html_url=html_url,
            )
            session.add(new_user)
        session.commit()

    # ======================
    # Step 4: 生成 JWT
    # ======================

    payload = {
        "github_id": github_id,
        "login": login,
        "name": name,
        "avatar": avatar,
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRE_HOURS),
    }

    token = jwt.encode(payload, JWT_SECRET, algorithm="HS256")

    # ======================
    # Step 5: 重定向前端
    # ======================

    # 如果未配置 REDIRECT_AFTER_LOGIN，则回退到 SITE_URL
     
    url = f"{REDIRECT_AFTER_LOGIN}?token={token}"

    return RedirectResponse(url)


# ======================
# Guest session: anonymous browsing
# ======================

@router.post("/guest")
def guest_session():
    """创建匿名游客用户，返回 JWT token（24h 过期）。"""
    import uuid as _uuid

    guest_id = f"guest_{_uuid.uuid4().hex[:16]}"
    uid = guest_id
    now = datetime.utcnow()

    with Session(engine) as session:
        new_user = User(
            user_id=uid,
            username=f"游客-{guest_id[-6:]}",
            file_tree="[]",
            github_id=None,
            html_url=None,
            avatar=None,
        )
        session.add(new_user)
        session.commit()

    payload = {
        "github_id": guest_id,
        "login": f"游客-{guest_id[-6:]}",
        "name": "游客",
        "avatar": None,
        "is_guest": True,
        "exp": now + timedelta(hours=JWT_EXPIRE_HOURS),
    }

    token = jwt.encode(payload, JWT_SECRET, algorithm="HS256")

    return JSONResponse({"token": token, "is_guest": True})


# ======================
# Step 6: 获取当前用户
# ======================

@router.get("/me")
def me(request: Request):

    token = request.headers.get("Authorization")

    if not token:
        raise HTTPException(401, "missing token")

    token = token.replace("Bearer ", "")

    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except Exception:
        raise HTTPException(401, "invalid token")

    if payload.get("auth_method") == "email":
        user_id = payload.get("user_id")
        email = payload.get("email")
        with Session(engine) as session:
            user = session.get(User, user_id)
            return JSONResponse({
                "id": user_id,
                "login": email,
                "name": user.username if user else email.split("@")[0],
                "avatar": user.avatar if user else None,
            })

    return JSONResponse({
        "id": payload["github_id"],
        "login": payload["login"],
        "name": payload["name"],
        "avatar": payload["avatar"],
    })