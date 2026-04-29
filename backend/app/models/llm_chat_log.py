"""大模型交互日志表 llm_chat_log。"""
from datetime import datetime, timezone
from typing import Optional

from sqlmodel import Field, SQLModel


def _default_created_at() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


class LlmChatLog(SQLModel, table=True):
    __tablename__ = "llm_chat_log"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: Optional[str] = Field(default=None, max_length=128)
    file_id: Optional[str] = Field(default=None, max_length=128)
    question: str = Field(max_length=65535)
    answer: Optional[str] = Field(default=None, max_length=65535)
    prompt_tokens: int = Field(default=0)
    completion_tokens: int = Field(default=0)
    total_tokens: int = Field(default=0)
    model: Optional[str] = Field(default=None, max_length=128)
    extra: Optional[str] = Field(default=None, max_length=4096)
    created_at: str = Field(default_factory=_default_created_at, max_length=64)
