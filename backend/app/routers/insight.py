"""数据洞察：读取当前用户文件的本地磁盘 content（Excel JSON）→ 千问生成指标与 SQL → pandasql 执行 → 千问/ChatGPT 生成 Markdown 报告。

支持 2 天缓存：分析结果会写入 files.analysis_markdown / analysis_time，命中缓存时直接返回，降低耗时与 token。"""
import json
import re
from datetime import datetime, timedelta

from typing import List, Dict
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from openai import OpenAI
from pandasql import sqldf
from pydantic import BaseModel
from sqlmodel import Session

from app.config import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL, OPENAI_API_KEY
from app.database import get_session, engine
from app.deps import get_current_user
from app.models.file import File
from app.storage import read_file_content
from app.json_util import safe_json_dumps
from app.response import success
from app.schema import content_to_dataframe, load_schema
from app.pandasai_llm import chat_with_dataframe
from fastapi.encoders import jsonable_encoder
import numpy as np

router = APIRouter(prefix="/insight", tags=["insight"])


class InsightAnalyzeRequest(BaseModel):
    file_id: str  # 文件 id（files 表主键），当前用户从 JWT 解析


class InsightChatRequest(BaseModel):
    """对某个文件的数据进行自然语言问答（PandasAI）。当前用户从 JWT 解析。"""
    file_id: str
    question: str


def _call_qianwen_step1(filename: str, cnt: int, columns_desc: list[Dict]) -> str:
    schema_str = json.dumps(build_prompt_columns(columns_desc), ensure_ascii=False, indent=2)

    if not DASHSCOPE_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="DASHSCOPE_API_KEY not set; set env for 千问",
        )

    client = OpenAI(api_key=DASHSCOPE_API_KEY, base_url=DASHSCOPE_BASE_URL)

    
    prompt = f"""
你是业务专家。请根据数据摘要：

【字段类型规则】

category：
- 维度字段
- 主要用于 GROUP BY

percent：
- 百分比指标
- 不可使用 SUM，AVG
- 可以使用 MAX / MIN
- 可用于排序或分组统计

id：
- 唯一标识
- 只能用于 COUNT 或 COUNT DISTINCT

rank：
- 数值越小表示排名越靠前；不可用于求和或平均计算

【SQL规则】

1. SQL 表名必须为 df
2. 列名必须与提供的字段完全一致
3. percent 类型禁止使用 SUM
4. SQL 仅允许使用：
   - SELECT
   - GROUP BY
   - ORDER BY
   - LIMIT

【数据表信息】

文件名：{filename}
数据行数：{cnt}

字段信息：

{schema_str}

【任务】

基于以上数据表，设计 **5～8 个有业务意义的关键分析指标**。  
指标应能够反映不同城市、商圈、门店模式或时段之间的经营差异。

【输出要求】
    1. 使用 Markdown 标题区分【行业识别】、【痛点分析】
"""

    print("prompt: ", prompt)

    resp = client.chat.completions.create(
        model="qwen-max",
        messages=[{"role": "user", "content": prompt}],
    )

    # 🔥 打印 token 使用情况
    if hasattr(resp, "usage") and resp.usage:
        print("==== 千问指标生成 Token 使用 ====")
        print("model:", "qwen-turbo")
        print("prompt_tokens:", resp.usage.prompt_tokens)
        print("completion_tokens:", resp.usage.completion_tokens)
        print("total_tokens:", resp.usage.total_tokens)
        print("prompt_length:", len(prompt))
        print("================================")

    text = (resp.choices[0].message.content or "").strip()

    print("industry analysis: ", text)

    return text

def _call_qianwen_step2(filename: str, cnt: int, columns_desc: list[Dict], industry_info: str) -> list[Dict]:
    """调用千问，返回关键指标与 SQL（要求返回可解析的 SQL 块）。"""

    schema_str = json.dumps(build_prompt_columns(columns_desc), ensure_ascii=False, indent=2)

    if not DASHSCOPE_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="DASHSCOPE_API_KEY not set; set env for 千问",
        )

    client = OpenAI(api_key=DASHSCOPE_API_KEY, base_url=DASHSCOPE_BASE_URL)

    
    prompt = f"""
你是一名资深数据分析师，需要基于给定的数据表，和行业信息生成关键分析指标。
【行业信息】：
    {industry_info}

【数据表信息】：

文件名：{filename}
数据行数：{cnt}

【字段信息】：
  【字段类型规则】
    category：
    - 维度字段
    - 主要用于 GROUP BY

    percent：
    - 百分比指标
    - 不可使用 SUM，AVG
    - 可以使用 MAX / MIN
    - 可用于排序或分组统计

    id：
    - 唯一标识
    - 只能用于 COUNT 或 COUNT DISTINCT

    rank：
    - 数值越小表示排名越靠前；不可用于求和或平均计算

    【SQL规则】

    1. SQL 表名必须为 df
    2. 列名必须与提供的字段完全一致
    3. percent 类型禁止使用 SUM
    4. SQL 仅允许使用：
    - SELECT
    - GROUP BY
    - ORDER BY
    - LIMIT
    
{schema_str}

【任务】

基于以上数据表，设计 **5～8 个有业务意义的关键分析指标**。  
指标应能够反映不同城市、商圈、门店模式或时段之间的经营差异。

【输出要求】

只输出 JSON 数组，不要任何解释文字。

格式如下：

[
  {{"name":"指标名称","sql":"SELECT ... FROM df ..."}}
]
"""

    print("prompt: ", prompt)

    resp = client.chat.completions.create(
        model="qwen-max",
        messages=[{"role": "user", "content": prompt}],
    )

    # 🔥 打印 token 使用情况
    if hasattr(resp, "usage") and resp.usage:
        print("==== 千问指标生成 Token 使用 ====")
        print("model:", "qwen-turbo")
        print("prompt_tokens:", resp.usage.prompt_tokens)
        print("completion_tokens:", resp.usage.completion_tokens)
        print("total_tokens:", resp.usage.total_tokens)
        print("prompt_length:", len(prompt))
        print("================================")

    text = (resp.choices[0].message.content or "").strip()

    # 提取 JSON
    m = re.search(r"\[[\s\S]*\]", text)
    if m:
        text = m.group(0)

    metrics = json.loads(text)
    print("metrics:")

    print(metrics)

    return metrics


def _run_sql(df: pd.DataFrame, sql: str):
    """用 pandasql 在 df 上执行 SQL，表名为 df。"""
    sql = sql.strip().rstrip(";")
    if not sql.upper().startswith("SELECT"):
        return None
    try:
        return sqldf(sql, {"df": df})
    except Exception:
        return None


def _run_metrics(df: pd.DataFrame, metrics: list[dict]) -> list[dict]:
    """
    执行每条 SQL，返回指标结果
    - 单值指标：value
    - 多行指标：data(columns + rows)
    """

    results = []

    for m in metrics:

        metric = m.get("name", "未知指标")
        sql = m.get("sql", "")

        tbl = _run_sql(df, sql)

        if tbl is None:
            results.append({
                "metric": metric,
                "error": "执行失败",
                "sql": sql
            })
            continue

        # 单值指标
        if len(tbl) == 1 and len(tbl.columns) == 1:

            val = _cell_to_native(tbl.iloc[0, 0])

            results.append({
                "metric": metric,
                "value": val,
                "sql": sql
            })

        else:

            columns = [str(c) for c in tbl.columns]

            rows = [
                [_cell_to_native(tbl.iloc[i, j]) for j in range(len(columns))]
                for i in range(len(tbl))
            ]

            item = {
                "metric": metric,
                "data": {
                    "columns": columns,
                    "rows": rows
                },
                "sql": sql
            }

            # 自动推断 dimension / measure（如果是两列）
            if len(columns) == 2:
                item["dimension"] = columns[0]
                item["measure"] = columns[1]

            results.append(item)

    print("results:", results)

    return results


def _cell_to_native(x):
    """DataFrame 单元格转 Python 原生类型，便于 JSON 序列化。"""
    if pd.isna(x):
        return None
    if hasattr(x, "isoformat") and callable(getattr(x, "isoformat")):
        return x.isoformat()
    if hasattr(x, "item") and callable(getattr(x, "item")):
        try:
            v = x.item()
            if hasattr(v, "isoformat") and callable(getattr(v, "isoformat")):
                return v.isoformat()
            return v
        except (ValueError, TypeError):
            return str(x)
    return str(x) if not isinstance(x, (str, int, float, bool)) else x




def _call_qianwen_step3(metrics_results: list[dict], filename: str):
    client = OpenAI(
        api_key=DASHSCOPE_API_KEY,
        base_url=DASHSCOPE_BASE_URL
    )

    # 构造结构化指标
    metrics_struct = []
    MAX_ROWS = 20
    for r in metrics_results:
        item = {"metric": r.get("metric") or r.get("name") or "未知指标"}
        # 单值
        if "value" in r:
            item["value"] = r["value"]

        # 表格
        if "table" in r:
            data = r["table"]
            columns = data[0] if len(data) > 0 else []
            rows = data[1:MAX_ROWS+1] if len(data) > 1 else []
            item["data"] = {"columns": columns, "rows": rows}

        # 错误
        if "error" in r:
            item["error"] = r["error"]
            item["note"] = "该指标执行失败，无法分析"

        metrics_struct.append(item)

    metrics_json = safe_json_dumps(metrics_struct)

    prompt = f"""
你是一名商业数据分析顾问。

请基于以下经营指标生成分析报告。

输出JSON：
{{
 "summary": "...",
 "key_findings": ["- ..."],
 "recommendations": ["💡 建议：..."]
}}

指标数据：
{metrics_json}
"""

    resp = client.chat.completions.create(
        model="qwen3-max",
        temperature=0.3,
        response_format={"type": "json_object"},
        messages=[{"role": "user", "content": prompt}],
    )

    content = resp.choices[0].message.content

    return json.loads(content) # type: ignore


def build_prompt_columns(columns_desc: list[dict]) -> list[dict]:
    """
    将 columns_desc 转换成适合 LLM Prompt 的字段描述
    """
    result = []

    for col in columns_desc:
        name = col["name"]
        col_type = col["type"]
        desc = col["desc"]

        result.append({
            "name": name,
            "type": col_type,
            "describe": desc
        })

    return result


def _run_insight_job(file_id: str) -> None:
    """
    后台执行完整的数据洞察流程：
    - 读取文件 content → DataFrame
    - 生成列描述 → 调用千问获取指标 SQL → 执行 SQL 得到指标结果
    - 调用千问生成 Markdown 报告
    - 将结果写回 files.analysis_markdown / analysis_metrics / analysis_time / analysis_status
    """
    with Session(engine) as session:
        file_ = session.get(File, file_id)
        if not file_:
            return

        try:
            content = read_file_content(file_id)
            df = content_to_dataframe(content or "{}")
            if df.empty:
                raise ValueError("file content is empty or invalid excel data")

            df_rows = len(df)
            columns_desc = load_schema(df)
            data_name = file_.file_name

            industry_info = _call_qianwen_step1(data_name, df_rows, columns_desc)
            metrics = _call_qianwen_step2(data_name, df_rows, columns_desc, industry_info)
            if not metrics:
                raise RuntimeError("千问未返回有效指标与 SQL，请重试或检查 DASHSCOPE_API_KEY")

            metrics_results = _run_metrics(df, metrics)
            markdown = _call_qianwen_step3(metrics_results, data_name)

            file_.analysis_markdown = safe_json_dumps(markdown)
            file_.analysis_metrics = safe_json_dumps(metrics_results)
            file_.analysis_time = datetime.utcnow()
            file_.analysis_status = "done"
        except Exception:
            # 出现异常时写入简要错误信息，避免前端一直处于 doing 状态
            error_metrics = [
                {
                    "name": "系统错误",
                    "error": "数据洞察过程中发生错误，请稍后重试",
                }
            ]
            error_markdown = {
                "summary": "数据洞察失败",
                "key_findings": ["分析过程中发生错误，未能生成有效结果"],
                "recommendations": ["请稍后重试，或检查源数据是否完整有效。"],
            }
            file_.analysis_markdown = safe_json_dumps(error_markdown)
            file_.analysis_metrics = safe_json_dumps(error_metrics)
            file_.analysis_time = datetime.utcnow()
            file_.analysis_status = "done"

        session.add(file_)
        session.commit()


@router.post("/analyze")
def analyze_demo_file(
    body: InsightAnalyzeRequest,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    数据洞察（异步 + 轮询）。当前用户从 JWT 解析，仅允许分析自己的文件。
    """
    from app.deps import current_user_id

    file_id = (body.file_id or "").strip()
    if not file_id:
        raise HTTPException(status_code=400, detail="missing file_id")

    uid = current_user_id(payload)
    file_ = session.get(File, file_id)
    if not file_:
        raise HTTPException(status_code=404, detail="file not found")
    if file_.user_id != uid:
        raise HTTPException(status_code=403, detail="file does not belong to current user")

    status = getattr(file_, "analysis_status", "undo") or "undo"

    # ✅ 缓存命中且结果仍在有效期内：直接返回结果
    try:
        if (
            status == "done"
            and file_.analysis_time
            and file_.analysis_metrics
            and file_.analysis_markdown
            and datetime.utcnow() - file_.analysis_time < timedelta(days=2)
        ):
            metrics_json = json.loads(file_.analysis_metrics)
            markdown = json.loads(file_.analysis_markdown)
            return success(
                data={
                    "status": "done",
                    "metrics": metrics_json,
                    "analysis_markdown": markdown,
                }
            )
    except (TypeError, json.JSONDecodeError):
        # 解析异常视为需要重新分析
        status = "undo"

    # 正在分析中，直接返回 doing，让前端稍后轮询
    if status == "doing":
        return success(data={"status": "doing"})

    # 启动新的后台任务
    file_.analysis_status = "doing"
    session.add(file_)
    session.commit()

    background_tasks.add_task(_run_insight_job, file_id)

    return success(data={"status": "doing"})


@router.post("/chat")
def chat_file(
    body: InsightChatRequest,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """
    对指定文件的数据进行自然语言问答（基于 PandasAI + LiteLLM）。
    当前用户从 JWT 解析，仅允许访问自己的文件。
    """
    from app.deps import current_user_id

    file_id = (body.file_id or "").strip()
    question = (body.question or "").strip()
    if not file_id:
        raise HTTPException(status_code=400, detail="missing file_id")
    if not question:
        raise HTTPException(status_code=400, detail="missing question")

    uid = current_user_id(payload)
    file_ = session.get(File, file_id)
    if not file_:
        raise HTTPException(status_code=404, detail="file not found")
    if file_.user_id != uid:
        raise HTTPException(status_code=403, detail="file does not belong to current user")

    content = read_file_content(file_id)
    df = content_to_dataframe(content or "{}")
    if df.empty:
        raise HTTPException(status_code=400, detail="file content is empty or invalid excel data")

    try:
        answer = chat_with_dataframe(
            df,
            question,
            user_id=uid,
            file_id=file_id,
        )

        # ✅ 转换 numpy 类型为原生 Python 类型
        def convert_numpy(obj):
            if isinstance(obj, np.integer):
                return int(obj)
            if isinstance(obj, np.floating):
                return float(obj)
            return obj

        answer_safe = convert_numpy(answer)

        # 使用 jsonable_encoder 进一步确保安全
        answer_json = jsonable_encoder(answer_safe)

    except RuntimeError as e:
        if "OPENAI_API_KEY" in str(e):
            raise HTTPException(status_code=503, detail="OPENAI_API_KEY not set; cannot use chat")
        raise HTTPException(status_code=502, detail=str(e))

    return success(data={"answer": answer_json})