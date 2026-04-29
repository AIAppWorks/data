"""event_log 写入接口。当前用户从 JWT 解析，不再信任 body 中的 user_id。"""
import json
from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from sqlmodel import Session

from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.event_log import EventLog
from app.response import success

router = APIRouter(prefix="/event-log", tags=["event_log"])


def _client_ip(request: Request) -> str:
    """从请求中解析客户端 IP。"""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else ""


def _normalize_events(body: Any) -> list:
    """兼容两种格式：1) 直接数组 [ {...}, ... ]；2) 对象 { events: [...] }。"""
    if isinstance(body, list):
        return body
    if isinstance(body, dict) and "events" in body:
        return body["events"] if isinstance(body["events"], list) else []
    return []


@router.post("")
def create_event_log(
    request: Request,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
    body: Any = Body(..., embed=False),
):
    """
    写入一条应用行为记录。当前用户从 JWT 解析并写入 user_id。
    请求体支持两种格式：
    1) 直接数组：[{ "event_id": "file_select", "event_time": 1773538682504, "file_id": "file_xxx" }]
    2) 对象：{ "events": [...] }（兼容旧格式）
    """
    events = _normalize_events(body)
    if not events:
        raise HTTPException(status_code=400, detail="events 不能为空")

    ip = _client_ip(request)
    uid = current_user_id(payload)

    row = EventLog(
        user_id=uid,
        ip=ip,
        events=json.dumps(events, ensure_ascii=False),
    )
    session.add(row)
    session.commit()
    return success()
