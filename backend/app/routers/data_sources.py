"""数据源：POST /api/data-sources，GET /api/data-sources/:id/tables。鉴权统一用 JWT。"""
import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.data_source import DataSource
from app.response import success
from app.routers.databases import (
    _build_mysql_url,
    _build_postgresql_url,
    _list_tables,
)

router = APIRouter(prefix="/data-sources", tags=["data_sources"])


class DataSourceCreate(BaseModel):
    type: str  # mysql, postgresql 等
    config: str  # 连接配置的 JSON 字符串


@router.post("")
def create_data_source(
    body: DataSourceCreate,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    添加数据源：将 type、config 写入 data_sources 表，返回新记录的主键 id。
    当前用户从 JWT 解析，数据源归属该用户。
    """
    uid = current_user_id(payload)
    type_ = (body.type or "").strip()
    if not type_:
        raise HTTPException(status_code=400, detail="missing type")

    config_str = (body.config or "").strip()
    if not config_str:
        raise HTTPException(status_code=400, detail="missing config")
    try:
        json.loads(config_str)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="config is not valid JSON")

    row = DataSource(user_id=uid, type=type_, config=config_str)
    session.add(row)
    session.commit()
    session.refresh(row)
    return success(data={"id": row.id})


@router.get("/{data_source_id}/tables")
def list_tables(
    data_source_id: int,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    根据数据源 id 查 data_sources.config，连接库并返回该库下所有表。
    当前用户从 JWT 解析，仅允许访问归属自己的数据源，否则 403。
    """
    uid = current_user_id(payload)
    row = session.get(DataSource, data_source_id)
    if not row:
        raise HTTPException(status_code=404, detail="data source not found")
    if getattr(row, "user_id", None) != uid:
        raise HTTPException(status_code=403, detail="data source does not belong to current user")

    try:
        config = json.loads(row.config) if isinstance(row.config, str) else row.config
    except (TypeError, json.JSONDecodeError):
        raise HTTPException(status_code=500, detail="invalid data source config")

    if not isinstance(config, dict):
        raise HTTPException(status_code=500, detail="invalid data source config")

    db_type = (row.type or "").strip().lower()
    if db_type in ("mysql", "mariadb"):
        url = _build_mysql_url(config)
    elif db_type in ("postgresql", "postgres"):
        url = _build_postgresql_url(config)
    else:
        raise HTTPException(status_code=400, detail=f"unsupported database type: {row.type}")

    try:
        tables = _list_tables(url)
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"连接数据库失败: {getattr(e, 'message', str(e))}",
        )

    return success(data=tables)
