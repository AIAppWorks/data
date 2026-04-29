"""图表 Series 接口：根据横轴/纵轴及聚合方式，用 pandas + SQL 计算 ECharts 的 categories 与 series。"""
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from pandasql import sqldf
from pydantic import BaseModel
from sqlmodel import Session

from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.file import File
from app.response import success
from app.schema import content_to_dataframe
from app.storage import read_file_content

router = APIRouter(prefix="/chart", tags=["chart"])

# 支持的聚合方式（SQL 函数名）
AGG_MAP = {"sum": "SUM", "max": "MAX", "min": "MIN", "avg": "AVG"}


class ChartSeriesRequest(BaseModel):
    file_id: str
    chart_type: str  # "bar" | "line" | "pie"
    x_axis_columns: list[str]
    y_axis_columns: list[str]
    y_axis_aggregation: Optional[dict[str, str]] = None  # 列名 -> "sum"|"max"|"min"|"avg"


def _quote_sql_identifier(name: str) -> str:
    """SQLite 标识符加双引号并转义内部双引号。"""
    escaped = str(name).replace('"', '""')
    return f'"{escaped}"'


def _safe_aggregate(agg: str) -> str:
    return AGG_MAP.get((agg or "").lower(), "MAX")


@router.post("/series")
def chart_series(
    body: ChartSeriesRequest,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    根据 file_id 读取文件 content，按 x_axis_columns 分组、y_axis_columns 聚合，
    用 pandas + SQL 计算并返回 ECharts 所需的 categories 与 series。当前用户从 JWT 解析。
    """
    uid = current_user_id(payload)
    file_id = (body.file_id or "").strip()
    if not file_id:
        raise HTTPException(status_code=400, detail="missing file_id")
    if not body.chart_type:
        raise HTTPException(status_code=400, detail="missing chart_type")
    if not body.x_axis_columns:
        raise HTTPException(status_code=400, detail="x_axis_columns cannot be empty")
    if not body.y_axis_columns:
        raise HTTPException(status_code=400, detail="y_axis_columns cannot be empty")

    file_ = session.get(File, file_id)
    if not file_:
        raise HTTPException(status_code=404, detail="file not found")
    if file_.user_id != uid:
        raise HTTPException(status_code=403, detail="file does not belong to current user")

    content = read_file_content(file_id)
    df = content_to_dataframe(content or "{}")
    if df.empty:
        raise HTTPException(status_code=400, detail="file content is empty or invalid")

    # 列名统一为字符串，便于后续引用
    df.columns = [str(c) for c in df.columns]
    missing_x = [c for c in body.x_axis_columns if c not in df.columns]
    missing_y = [c for c in body.y_axis_columns if c not in df.columns]
    if missing_x:
        raise HTTPException(status_code=400, detail=f"x_axis_columns not found: {missing_x}")
    if missing_y:
        raise HTTPException(status_code=400, detail=f"y_axis_columns not found: {missing_y}")

    # 横轴类别：多列用 "-" 拼接，去重保序
    x_cols = body.x_axis_columns
    cat_series = df[x_cols].astype(str).agg("-".join, axis=1)
    df = df.copy()
    df["_cat"] = cat_series
    categories = cat_series.drop_duplicates().tolist()

    aggregation = body.y_axis_aggregation or {}

    series_list = []
    for y_col in body.y_axis_columns:
        agg_func = _safe_aggregate(aggregation.get(y_col))
        col_quoted = _quote_sql_identifier(y_col)
        # 非数字按 0 处理：在 SQL 里用 CAST 或 COALESCE
        sql = f'SELECT _cat, {agg_func}(CAST({col_quoted} AS REAL)) as val FROM df GROUP BY _cat'
        try:
            res = sqldf(sql, {"df": df})
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"aggregation failed for column {y_col}: {e}")
        # 按 categories 顺序对齐，缺失或 NaN 填 0
        val_map = {}
        for k, v in zip(res["_cat"].astype(str), res["val"]):
            val_map[k] = 0.0 if pd.isna(v) else float(v)
        data = [val_map.get(c, 0.0) for c in categories]
        series_list.append({"name": y_col, "data": data})

    return success(data={"categories": categories, "series": series_list})
