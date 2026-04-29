"""用户：注册（按 token 确保用户存在）、获取/更新当前用户目录树。"""
import json
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.config import DEMO_DIR
from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.file import File
from app.models.user import User, FileTreeUpdate
from app.response import success
from app.storage import write_file_content

router = APIRouter(prefix="/users", tags=["users"])
current_user_router = APIRouter(prefix="/user", tags=["users"])

# 注册时初始化的示例文件列表：每项为 [展示文件名, demo 数据源键]，对应 demo/{key}.json
INIT_FILE_NAMES = [
    ["2025年度Q4全国餐饮连锁经营.xlsx", "demo1"],
    ["美团订单.xlsx", "demo2"],
    # ["学生成绩表.xlsx", "demo3"],
]




def _read_demo_content(demo_key: str) -> str:
    """根据 demo 键读取 demo/{demo_key}.json 内容，不存在或读失败则返回 "{}"。"""
    path = DEMO_DIR / f"{demo_key}.json"
    if not path.exists():
        return "{}"
    try:
        return path.read_text(encoding="utf-8")
    except Exception:
        return "{}"


def _init_user_files(user_id: str, session: Session) -> list[dict]:
    """
    为新用户创建示例文件并写入磁盘，每个文件使用 INIT_FILE_NAMES 中对应的 demo 数据源。
    返回用于 file_tree 的 children 列表 [{ file_id, name, type: "file" }, ...]。
    """
    now = datetime.utcnow()
    children = []
    for file_name, demo_key in INIT_FILE_NAMES:
        content = _read_demo_content(demo_key)
        file_size = len(content.encode("utf-8"))
        file_id = f"file_{uuid.uuid4().hex}"
        write_file_content(file_id, content)
        file_ = File(
            id=file_id,
            user_id=user_id,
            file_name=file_name,
            sheet_arr="[]",
            file_size=file_size,
            create_time=now,
            update_time=now,
        )
        session.add(file_)
        children.append({"file_id": file_id, "name": file_name, "type": "file"})
    return children


@router.post("/register")
def register_user(
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    根据 JWT 确保当前用户在 users 表存在；若不存在则创建并初始化示例数据。
    无请求体，用户身份从 Authorization: Bearer <token> 解析。
    """
    uid = current_user_id(payload)
    name = payload.get("name") or payload.get("login") or uid
    avatar = payload.get("avatar")
    existing = session.get(User, uid)
    if existing:
        return success(data=existing.model_dump())
    user = User(
        user_id=uid,
        username=name,
        file_tree="[]",
        avatar=avatar,
        github_id=payload.get("github_id"),
    )
    session.add(user)
    children = _init_user_files(uid, session)
    initial_tree = [
        {"name": "示例数据", "type": "folder", "children": children},
    ]
    user.file_tree = json.dumps(initial_tree, ensure_ascii=False)
    session.add(user)
    session.commit()
    session.refresh(user)
    return success(data=user.model_dump())


@current_user_router.get("/file-tree")
def get_file_tree(
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """获取当前用户目录树，用户从 JWT 解析。若用户尚未入库则先创建（与 register 一致），再返回目录树。"""
    uid = current_user_id(payload)
    user = session.get(User, uid)
    if not user:
        # 首次访问：确保用户存在（与 register 逻辑一致）
        name = payload.get("name") or payload.get("login") or uid
        avatar = payload.get("avatar")
        user = User(
            user_id=uid,
            username=name,
            file_tree="[]",
            avatar=avatar,
            github_id=payload.get("github_id"),
        )
        session.add(user)
        children = _init_user_files(uid, session)
        initial_tree = [{"name": "示例数据", "type": "folder", "children": children}]
        user.file_tree = json.dumps(initial_tree, ensure_ascii=False)
        session.add(user)
        session.commit()
        session.refresh(user)
    try:
        tree = json.loads(user.file_tree) if user.file_tree else []
    except json.JSONDecodeError:
        tree = []
    return success(data={"file_tree": tree})


@current_user_router.put("/file-tree")
def update_file_tree(
    body: FileTreeUpdate,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """更新当前用户目录树（传完整树，覆盖保存），用户从 JWT 解析。若用户尚未入库则先创建再更新。"""
    uid = current_user_id(payload)
    user = session.get(User, uid)
    if not user:
        name = payload.get("name") or payload.get("login") or uid
        user = User(
            user_id=uid,
            username=name,
            file_tree="[]",
            avatar=payload.get("avatar"),
            github_id=payload.get("github_id"),
        )
        session.add(user)
        session.commit()
        session.refresh(user)
    user.file_tree = json.dumps(body.file_tree, ensure_ascii=False)
    session.add(user)
    session.commit()
    session.refresh(user)
    return success(data={"file_tree": body.file_tree})

