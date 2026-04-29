"""数据库表列表：根据数据源 id 查 config，连接库并返回该库下所有表。"""
import json
import urllib.parse
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import create_engine, inspect
from sqlmodel import Session

from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.data_source import DataSource
from app.response import success

router = APIRouter(prefix="/databases", tags=["databases"])


def _build_mysql_url(config: dict) -> str:
    host = config.get("host") or "127.0.0.1"
    port = int(config.get("port") or 3306)
    dbname = config.get("dbname") or config.get("database") or ""
    user = config.get("user") or ""
    password = config.get("password") or ""
    password = urllib.parse.quote_plus(str(password))
    return f"mysql+pymysql://{user}:{password}@{host}:{port}/{dbname}"


def _build_postgresql_url(config: dict) -> str:
    host = config.get("host") or "127.0.0.1"
    port = int(config.get("port") or 5432)
    dbname = config.get("dbname") or config.get("database") or ""
    user = config.get("user") or ""
    password = config.get("password") or ""
    password = urllib.parse.quote_plus(str(password))
    return f"postgresql+psycopg2://{user}:{password}@{host}:{port}/{dbname}"


def _list_tables(url: str) -> list[dict]:
    """连接数据库并返回表列表，每项 { id, name }。"""
    engine = create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 10})
    try:
        inspector = inspect(engine)
        names = inspector.get_table_names()
    finally:
        engine.dispose()
    result = []
    for name in names:
        result.append({"id": f"t_{name}", "name": name})
    return result


@router.get("/{data_source_id}/tables")
def list_database_tables(
    data_source_id: int,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    根据数据源 id 从 data_sources 表取 config，连接对应数据库并返回该库下所有表。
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
