"""文件内容本地磁盘读写：按 file_id 存为 storage/files/{file_id}.json。"""
from pathlib import Path

from app.config import FILES_STORAGE_DIR


def _safe_file_path(file_id: str) -> Path:
    """根据 file_id 得到存储路径，禁止路径穿越。"""
    if not file_id or ".." in file_id or "/" in file_id or "\\" in file_id:
        raise ValueError("invalid file_id")
    return FILES_STORAGE_DIR / f"{file_id}.json"


def read_file_content(file_id: str) -> str:
    """从磁盘读取文件内容，不存在返回 "{}"。"""
    path = _safe_file_path(file_id)
    if not path.exists():
        return "{}"
    return path.read_text(encoding="utf-8")


def write_file_content(file_id: str, content: str) -> None:
    """将内容写入磁盘。"""
    path = _safe_file_path(file_id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def delete_file_content(file_id: str) -> None:
    """删除磁盘上的内容文件（存在则删）。"""
    path = _safe_file_path(file_id)
    if path.exists():
        path.unlink()
