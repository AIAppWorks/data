"""数据源表 data_sources 模型。"""
from datetime import datetime
from typing import Optional

from sqlmodel import Field, SQLModel


class DataSource(SQLModel, table=True):
    __tablename__ = "data_sources"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: str = Field(max_length=128, index=True)  # 归属用户（GitHub login）
    type: str = Field(max_length=64)  # mysql, postgresql 等
    config: str = Field(max_length=65535)  # 连接配置 JSON 字符串
    created_at: Optional[datetime] = Field(default_factory=datetime.utcnow)
