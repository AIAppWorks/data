"""用户表 users 模型。"""
from datetime import datetime
from typing import Any, Optional

from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    __tablename__ = "users"

    user_id: str = Field(primary_key=True, max_length=128)
    username: str = Field(max_length=256)
    avatar: Optional[str] = Field(default=None, max_length=512)  # 头像 URL（如 GitHub avatar_url）
    github_id: Optional[int] = Field(default=None)  # GitHub 用户 id
    html_url: Optional[str] = Field(default=None, max_length=512)  # GitHub 个人主页 URL
    email: Optional[str] = Field(default=None, max_length=256)  # 邮箱（邮箱登录用户）
    password_hash: Optional[str] = Field(default=None, max_length=256)  # 密码哈希（邮箱登录用户）
    file_tree: str = Field(default="[]", max_length=65535)  # JSON 字符串
    create_time: Optional[datetime] = Field(default_factory=datetime.utcnow)


class EmailRegisterRequest(SQLModel):
    email: str
    password: str


class EmailRegisterVerifyRequest(SQLModel):
    email: str
    code: str


class EmailLoginRequest(SQLModel):
    email: str
    password: str


class PasswordResetRequest(SQLModel):
    email: str


class PasswordResetVerifyRequest(SQLModel):
    email: str
    code: str


class PasswordResetConfirmRequest(SQLModel):
    email: str
    reset_token: str
    new_password: str


class UserRegister(SQLModel):
    """注册请求体。"""
    user_id: str
    username: Optional[str] = None  # 不传则生成 游客-xxx


class FileTreeUpdate(SQLModel):
    """目录树更新请求体：传完整树（见 API 文档示例结构）。"""
    file_tree: list[Any] = []  # 目录树 JSON 数组，可嵌套 name/type/children/file_id
