"""应用行为表 event_log 模型。"""
from typing import Any, Dict, List, Optional

from sqlmodel import Field, SQLModel


class EventLog(SQLModel, table=True):
    """应用行为表：记录 user_id、IP 以及前端上报的 events JSON。"""
    __tablename__ = "event_log"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: str = Field(max_length=128, index=True)
    ip: str = Field(max_length=64, default="")
    events: Optional[str] = Field(default=None, max_length=10_000)  # 原始事件 JSON 字符串


class EventLogCreate(SQLModel):
    """写入接口请求体。"""
    user_id: str
    events: List[Dict[str, Any]]
