"""用户自定义模型配置表 user_models。"""
from typing import Optional

from sqlmodel import Field, SQLModel


class UserModel(SQLModel, table=True):
    __tablename__ = "user_models"

    id: str = Field(primary_key=True, max_length=64)
    user_id: str = Field(max_length=128, index=True)
    name: str = Field(max_length=256)
    remark: Optional[str] = Field(default=None, max_length=1024)
    vendor: Optional[str] = Field(default=None, max_length=128)
    model_name: Optional[str] = Field(default=None, max_length=128)
    base_url: Optional[str] = Field(default=None, max_length=512)
    token_limit: Optional[int] = Field(default=None)
    price_per_1k: Optional[float] = Field(default=None)
    added_by: Optional[str] = Field(default=None, max_length=128)
    created_at: Optional[str] = Field(default=None, max_length=64)
