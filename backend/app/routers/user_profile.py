"""配置页与 Token 消耗页：/api/user/models 与 /api/user/usage，均需登录态。"""
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlmodel import Session, select

from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.file import File
from app.models.llm_chat_log import LlmChatLog
from app.models.user import User
from app.models.user_model import UserModel
from app.response import success

router = APIRouter(prefix="/user", tags=["user_profile"])


# ---------- 模型 CRUD 请求体 ----------


class UserModelCreate(BaseModel):
    name: str = ""
    remark: Optional[str] = None
    vendor: Optional[str] = None
    model_name: Optional[str] = None
    base_url: Optional[str] = None
    token_limit: Optional[int] = None
    price_per_1k: Optional[float] = None
    added_by: Optional[str] = None


class UserModelUpdate(BaseModel):
    name: Optional[str] = None
    remark: Optional[str] = None
    vendor: Optional[str] = None
    model_name: Optional[str] = None
    base_url: Optional[str] = None
    token_limit: Optional[int] = None
    price_per_1k: Optional[float] = None
    added_by: Optional[str] = None


def _row_to_model_obj(row: UserModel) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "remark": row.remark,
        "vendor": row.vendor,
        "model_name": row.model_name,
        "base_url": row.base_url,
        "token_limit": row.token_limit,
        "price_per_1k": row.price_per_1k,
        "added_by": row.added_by,
        "created_at": row.created_at,
    }


# ---------- 模型列表 ----------


@router.get("/models")
def list_models(
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """GET /api/user/models：返回当前用户的模型列表。"""
    user_id = current_user_id(payload)
    stmt = select(UserModel).where(UserModel.user_id == user_id).order_by(UserModel.created_at)
    rows = session.exec(stmt).all()
    return success(data=[_row_to_model_obj(r) for r in rows])


# ---------- 添加模型 ----------


@router.post("/models")
def create_model(
    body: UserModelCreate,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """POST /api/user/models：添加一条模型配置。"""
    user_id = current_user_id(payload)
    model_id = "m_" + uuid.uuid4().hex[:12]
    row = UserModel(
        id=model_id,
        user_id=user_id,
        name=body.name or "未命名",
        remark=body.remark,
        vendor=body.vendor,
        model_name=body.model_name,
        base_url=body.base_url,
        token_limit=body.token_limit,
        price_per_1k=body.price_per_1k,
        added_by=body.added_by,
        created_at=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return success(data=_row_to_model_obj(row))


# ---------- 更新模型 ----------


@router.put("/models/{model_id}")
def update_model(
    model_id: str,
    body: UserModelUpdate,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """PUT /api/user/models/:id：更新模型配置。"""
    user_id = current_user_id(payload)
    row = session.get(UserModel, model_id)
    if not row:
        raise HTTPException(status_code=404, detail="model not found")
    if row.user_id != user_id:
        raise HTTPException(status_code=403, detail="forbidden")
    if body.name is not None:
        row.name = body.name
    if body.remark is not None:
        row.remark = body.remark
    if body.vendor is not None:
        row.vendor = body.vendor
    if body.model_name is not None:
        row.model_name = body.model_name
    if body.base_url is not None:
        row.base_url = body.base_url
    if body.token_limit is not None:
        row.token_limit = body.token_limit
    if body.price_per_1k is not None:
        row.price_per_1k = body.price_per_1k
    if body.added_by is not None:
        row.added_by = body.added_by
    session.add(row)
    session.commit()
    session.refresh(row)
    return success(data=_row_to_model_obj(row))


# ---------- 删除模型 ----------


@router.delete("/models/{model_id}")
def delete_model(
    model_id: str,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """DELETE /api/user/models/:id：删除模型配置。"""
    user_id = current_user_id(payload)
    row = session.get(UserModel, model_id)
    if not row:
        raise HTTPException(status_code=404, detail="model not found")
    if row.user_id != user_id:
        raise HTTPException(status_code=403, detail="forbidden")
    session.delete(row)
    session.commit()
    return success(data={"ok": True})


# ---------- Token 消耗：汇总与分页列表 ----------


@router.get("/usage")
def get_usage(
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
    page: Optional[int] = Query(None, ge=1),
    page_size: Optional[int] = Query(None, ge=1, le=100),
):
    """
    GET /api/user/usage：总消耗汇总（不传 page）或分页列表（传 page + page_size）。
    按当前用户（JWT 中的 login）过滤 llm_chat_log。
    """
    user_id = current_user_id(payload)

    from sqlmodel import func

    # 汇总：总请求数、总 prompt/completion/total tokens
    agg = session.exec(
        select(
            func.count(LlmChatLog.id).label("total_requests"),
            func.coalesce(func.sum(LlmChatLog.prompt_tokens), 0).label("total_prompt_tokens"),
            func.coalesce(func.sum(LlmChatLog.completion_tokens), 0).label("total_completion_tokens"),
            func.coalesce(func.sum(LlmChatLog.total_tokens), 0).label("total_tokens"),
        ).where(LlmChatLog.user_id == user_id)
    ).one()
    total_requests = agg.total_requests or 0
    total_prompt_tokens = int(agg.total_prompt_tokens or 0)
    total_completion_tokens = int(agg.total_completion_tokens or 0)
    total_tokens = int(agg.total_tokens or 0)
    summary = {
        "total_requests": total_requests,
        "total_prompt_tokens": total_prompt_tokens,
        "total_completion_tokens": total_completion_tokens,
        "total_tokens": total_tokens,
    }

    if page is None or page_size is None:
        return success(data=summary)

    # 分页列表
    total_count = session.exec(
        select(func.count(LlmChatLog.id)).where(LlmChatLog.user_id == user_id)
    ).one() or 0
    offset = (page - 1) * page_size
    stmt = (
        select(LlmChatLog)
        .where(LlmChatLog.user_id == user_id)
        .order_by(LlmChatLog.id.desc())
        .offset(offset)
        .limit(page_size)
    )
    rows = session.exec(stmt).all()

    # 当前用户 username
    user_row = session.get(User, user_id)
    username = (user_row.username if user_row else None) or user_id
    # file_id -> file_name
    file_ids = list({r.file_id for r in rows if r.file_id})
    file_name_by_id = {}
    if file_ids:
        for f in session.exec(select(File).where(File.id.in_(file_ids))).all():
            file_name_by_id[f.id] = f.file_name or f.id

    list_data = [
        {
            "username": username,
            "file_name": file_name_by_id.get(r.file_id, "") if r.file_id else "",
            "created_at": r.created_at or "",
            "question": r.question or "",
            "answer": (r.answer[:500] + "..." if r.answer and len(r.answer) > 500 else (r.answer or "")),
            "prompt_tokens": r.prompt_tokens,
            "completion_tokens": r.completion_tokens,
            "total_tokens": r.total_tokens,
            "model": r.model or "",
        }
        for r in rows
    ]
    return success(
        data={
            "list": list_data,
            "total": total_count,
            "summary": summary,
        }
    )
