"""表内容：GET /api/table/:data_source_id/:table_id 及 /schema。数据源下的表只读，不落盘。"""
import json
import re

from app.json_util import safe_json_dumps

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import create_engine, inspect, text
from sqlmodel import Session

from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.data_source import DataSource
from app.response import success
from app.routers.databases import _build_mysql_url, _build_postgresql_url
from app.schema import load_schema

router = APIRouter(prefix="/table", tags=["table"])


def _resolve_table_name(table_id: str) -> str:
    """table_id 来自表列表的 id（如 t_cla），转为实际表名（如 cla）。"""
    if (table_id or "").startswith("t_"):
        return table_id[2:]
    return table_id or ""


def _validate_table_name(name: str) -> bool:
    """只允许表名包含字母数字、下划线、点（schema.table）。"""
    return bool(name and re.match(r"^[a-zA-Z0-9_.]+$", name))


def _get_engine_table_and_type(data_source_id: int, table_id: str, session: Session, uid: str):
    """获取 (engine, table_name, db_type)，否则抛 HTTPException。"""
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

    table_name = _resolve_table_name(table_id)
    if not _validate_table_name(table_name):
        raise HTTPException(status_code=400, detail="invalid table_id")

    # 校验表是否存在
    engine = create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 10})
    try:
        inspector = inspect(engine)
        if table_name not in inspector.get_table_names():
            raise HTTPException(status_code=404, detail="table not found")
    except HTTPException:
        engine.dispose()
        raise
    except Exception as e:
        engine.dispose()
        raise HTTPException(
            status_code=502,
            detail=f"连接数据库失败: {getattr(e, 'message', str(e))}",
        )

    return engine, table_name, db_type


def _cell_value_serializable(v) -> None | str | int | float | bool:
    """将 DataFrame 单元格转为 JSON 可序列化的值（含 Timestamp/datetime）。"""
    if pd.isna(v):
        return None
    if hasattr(v, "isoformat") and callable(getattr(v, "isoformat")):
        return v.isoformat()
    if hasattr(v, "item") and callable(getattr(v, "item")):
        try:
            x = v.item()
            if hasattr(x, "isoformat") and callable(getattr(x, "isoformat")):
                return x.isoformat()
            return x
        except (ValueError, TypeError):
            return str(v)
    if isinstance(v, (str, int, float, bool)):
        return v
    return str(v)


def _df_to_content(df: pd.DataFrame) -> dict:
    """将 DataFrame 转为 FortuneSheet 兼容的 content 格式。"""
    if df.empty:
        cell_data = []
    else:
        headers = list(df.columns.astype(str))
        cell_data = [[{"v": h} for h in headers]]
        for _, row in df.iterrows():
            r = []
            for v in row:
                r.append({"v": _cell_value_serializable(v)})
            cell_data.append(r)
    return {
        "sheets": [
            {"name": "Sheet1", "id": "0", "cellData": cell_data},
        ]
    }


@router.get("/{data_source_id}/{table_id}")
def get_table_content(
    data_source_id: int,
    table_id: str,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    获取数据源下某表的内容，返回与 GET /api/files/:file_id 类似的 content 格式。
    当前用户从 JWT 解析，仅允许访问归属自己的数据源。表数据只读。
    """
    uid = current_user_id(payload)
    engine, table_name, db_type = _get_engine_table_and_type(
        data_source_id, table_id, session, uid
    )

    if db_type in ("mysql", "mariadb"):
        q = text(f"SELECT * FROM `{table_name}`")
    else:
        q = text(f'SELECT * FROM "{table_name}"')
    try:
        df = pd.read_sql(q, engine)
    except Exception as e:
        engine.dispose()
        raise HTTPException(
            status_code=502,
            detail=f"查询表失败: {getattr(e, 'message', str(e))}",
        )
    engine.dispose()

    content = _df_to_content(df)
    schema_list = load_schema(df)
    schema_out = [{"name": s["name"], "type": s["type"]} for s in schema_list]

    return success(
        data={
            "content": safe_json_dumps(content),
            "schema": schema_out,
        }
    )


@router.get("/{data_source_id}/{table_id}/schema")
def get_table_schema(
    data_source_id: int,
    table_id: str,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    获取数据源下某表的列类型 schema。
    """
    uid = current_user_id(payload)
    engine, table_name, db_type = _get_engine_table_and_type(
        data_source_id, table_id, session, uid
    )

    if db_type in ("mysql", "mariadb"):
        q = text(f"SELECT * FROM `{table_name}` LIMIT 100")
    else:
        q = text(f'SELECT * FROM "{table_name}" LIMIT 100')
    try:
        df = pd.read_sql(q, engine)
    except Exception as e:
        engine.dispose()
        raise HTTPException(
            status_code=502,
            detail=f"查询表失败: {getattr(e, 'message', str(e))}",
        )
    engine.dispose()

    schema_list = load_schema(df)
    schema_out = [{"name": s["name"], "type": s["type"]} for s in schema_list]
    return success(data={"schema": schema_out if schema_out else None})
