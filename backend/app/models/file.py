"""文件表 files 模型。文件内容存本地磁盘，表内为元数据 + file_name / sheet_arr / file_size。"""
from datetime import datetime
from typing import Optional

from sqlmodel import Field, SQLModel


class File(SQLModel, table=True):
    __tablename__ = "files"

    id: str = Field(primary_key=True, max_length=64)  # file_id (UUID)
    user_id: str = Field(max_length=128, index=True)
    file_name: str = Field(max_length=256)  # 文件名
    sheet_arr: str = Field(default="[]", max_length=65535)  # 所有 sheet（JSON 数组字符串）
    file_size: int = Field(default=0)  # 文件大小（字节）
    analysis_markdown: Optional[str] = Field(default=None, max_length=2_000_000)
    analysis_metrics: Optional[str] = Field(default=None, max_length=2_000_000)  # 指标与指标值 JSON 数组，与 analysis_markdown 一起缓存
    analysis_status: Optional[str] = Field(default="undo", max_length=32)  # 洞察状态：undo / doing / done
    analysis_time: Optional[datetime] = None
    create_time: Optional[datetime] = Field(default_factory=datetime.utcnow)
    update_time: Optional[datetime] = Field(default_factory=datetime.utcnow)


class FileCreate(SQLModel):
    """创建文件请求体。user_id 不再使用，当前用户从 JWT 解析。"""
    user_id: Optional[str] = None  # 已废弃，仅兼容旧请求体
    file_name: Optional[str] = None
    sheet_arr: Optional[str] = None
    content: Optional[str] = None
    file_size: Optional[int] = None


class FileContentUpdate(SQLModel):
    """更新文件 content（Excel 数据）请求体，可同时更新 file_name、sheet_arr。"""
    content: str
    file_name: Optional[str] = None
    sheet_arr: Optional[str] = None
