"""数据表结构解析：从 Excel 内容 JSON 解析为 DataFrame，并生成列类型与描述（schema）。"""
import json
import pandas as pd

import warnings

# 关闭日期解析的冗余警告（可选，若想彻底消除日志）
warnings.filterwarnings('ignore', message='Could not infer format')


def content_to_dataframe(content: str):
    """将 Excel 内容 JSON（来自磁盘或请求体）转为 DataFrame。支持：
    - 二维数组（首行表头）
    - 对象数组
    - sheets[].data / rows / cellData
    """
    raw = json.loads(content) if isinstance(content, str) else content
    if raw is None:
        return pd.DataFrame()

    if isinstance(raw, list):
        if not raw:
            return pd.DataFrame()
        first = raw[0]
        if isinstance(first, dict):
            return pd.DataFrame(raw)
        if isinstance(first, (list, tuple)):
            return pd.DataFrame(raw[1:], columns=[str(x) for x in raw[0]])

    if isinstance(raw, dict):
        sheets = raw.get("sheets") or raw.get("data")
        if isinstance(sheets, list) and sheets:
            sheet = sheets[0]
            rows = (
                sheet.get("data")
                or sheet.get("rows")
                or sheet.get("cells")
                or sheet.get("cellData")
            )
            if isinstance(rows, list) and rows:
                if isinstance(rows[0], (list, tuple)):
                    cleaned = []
                    for row in rows:
                        new_row = []
                        for cell in row:
                            if isinstance(cell, dict):
                                new_row.append(cell.get("v"))
                            else:
                                new_row.append(cell)
                        cleaned.append(new_row)
                    return pd.DataFrame(
                        cleaned[1:],
                        columns=[str(x) for x in cleaned[0]],
                    )
                if isinstance(rows[0], dict):
                    return pd.DataFrame(rows)
        arr = raw.get("data") or raw.get("rows")
        if isinstance(arr, list) and arr and isinstance(arr[0], (list, tuple)):
            return pd.DataFrame(arr[1:], columns=[str(x) for x in arr[0]])

    return pd.DataFrame()


def _detect_type(col_name: str, series: pd.Series) -> str:
    """字段语义识别（增强版）- 解决日期解析警告+提升鲁棒性"""
    name = str(col_name).lower()
    s = series.dropna()
    if len(s) == 0:
        return "text"
    # 优化：保留原始类型样本，避免全转字符串影响数值判断
    sample = s.head(100)
    sample_str = sample.astype(str)  # 单独生成字符串版本用于特征匹配

    # 1. 关键词匹配（优先级最高）
    id_keywords = ["id", "编号", "学号", "订单号", "uid", "user_id", "昵称", "姓名"]
    if any(k in name for k in id_keywords):
        return "id"
    
    rank_keywords = ["排名", "名次", "rank", "position"]
    if any(k in name for k in rank_keywords):
        return "rank"
    
    percent_keywords = ["率", "比例", "percent", "ratio", "转化率", "成功率", "点击率", "元/㎡", "占比"]
    if any(k in name for k in percent_keywords):
        return "percent"
    
    amount_keywords = ["金额", "price", "amount", "revenue", "销售额", "gmv"]
    if any(k in name for k in amount_keywords):
        return "amount"
    
    time_keywords = ["时间", "time", "date", "日期", "created", "updated"]
    if any(k in name for k in time_keywords):
        return "datetime"

    # 2. 日期解析阶段（优化：尝试常见格式，减少自动推断）
    # 定义常见的日期/时间格式列表，按优先级尝试
    common_formats = [
        "%Y-%m-%d %H:%M:%S",  # 2026-03-12 10:30:00
        "%Y-%m-%d",            # 2026-03-12
        "%Y/%m/%d %H:%M:%S",   # 2026/03/12 10:30:00
        "%Y/%m/%d",            # 2026/03/12
        "%Y%m%d",              # 20260312
        "%d-%m-%Y",            # 12-03-2026
        "%d/%m/%Y"             # 12/03/2026
    ]
    
    try:
        # 先尝试指定格式解析，失败后再自动推断
        parsed = None
        for fmt in common_formats:
            try:
                parsed = pd.to_datetime(sample_str, format=fmt, errors="raise")
                break
            except Exception:
                continue
        # 若指定格式解析失败，用自动推断（保留原有逻辑）
        if parsed is None:
            parsed = pd.to_datetime(sample_str, errors="raise")
        
        # 判断是datetime还是date
        if (parsed.dt.hour.sum() + parsed.dt.minute.sum() + parsed.dt.second.sum()) > 0:
            return "datetime"
        return "date"
    except Exception:
        pass

    # 3. 特征匹配阶段（优化：基于字符串样本判断）
    # 百分比判断：处理可能的空格（比如 " 90 %"）
    percent_mask = sample_str.str.contains(r"\s*%", na=False)
    if percent_mask.mean() > 0.8:
        return "percent"
    
    # 金额判断：匹配¥/$/元，忽略空格
    amount_mask = sample_str.str.contains(r"[¥$元]\s*|^\d+\.?\d*\s*[¥$元]", na=False)
    if amount_mask.mean() > 0.6:
        return "amount"
    
    # ID判断：唯一值占比高+长度足够
    if sample.nunique() / len(sample) > 0.95 and sample_str.str.len().mean() >= 6:
        return "id"
    
    # 数值判断：尝试转换为浮点数（处理千分位、中文数字等）
    try:
        # 清理数值中的千分位、空格等
        clean_sample = sample_str.str.replace(",", "").str.replace(" ", "")
        clean_sample.astype(float)
        return "number"
    except Exception:
        pass
    
    # 分类类型判断
    if sample.nunique() < 20:
        return "category"
    
    # 兜底返回文本
    return "text"


def _build_desc(series: pd.Series, col_type: str) -> str:
    """根据类型生成字段描述"""
    s = series.dropna()
    if len(s) == 0:
        return "空列"
    if col_type == "rank":
        s = pd.to_numeric(series, errors="coerce").dropna()
        return f"排名字段；最小排名={int(s.min())}；最大排名={int(s.max())}；"
    if col_type in ["number", "amount"]:
        return (
            f"数值列；平均值={s.mean():.2f}；"
            f"最小值={s.min()}；最大值={s.max()}；"
            f"标准差={s.std():.2f}；"
            f"四分位数(Q1={s.quantile(0.25):.2f}, Q2={s.quantile(0.5):.2f}, Q3={s.quantile(0.75):.2f})"
        )
    if col_type == "percent":
        vals = s.astype(str).str.replace("%", "").astype(float)
        return f"百分比列；平均值={vals.mean():.2f}%；最大值={vals.max()}%"
    if col_type in ["datetime", "date"]:
        s = pd.to_datetime(s, errors="coerce")
        return f"时间列；范围 {s.min()} ~ {s.max()}"
    if col_type == "category":
        vc = s.value_counts(normalize=True).head(3)
        top = ", ".join([f"{k}({v:.1%})" for k, v in vc.items()])
        return f"分类列；共有{s.nunique()}个分类；Top3: {top}"
    if col_type == "text":
        vc = s.astype(str).value_counts().head(3)
        top = ", ".join([f"{k}({v})" for k, v in vc.items()])
        return f"文本列；唯一值{s.nunique()}；高频文本Top3: {top}"
    if col_type == "id":
        return f"ID列；唯一值{s.nunique()}"
    return ""


def load_schema(df: pd.DataFrame) -> list[dict]:
    """根据 DataFrame 返回列结构信息列表，每项为 { name, type, desc }。"""
    cols = []
    for c in df.columns:
        series = df[c]
        col_type = _detect_type(c, df[c])
        desc = _build_desc(series, col_type)
        cols.append({"name": c, "type": col_type, "desc": desc})
    return cols


def load_schema_from_content(content: str) -> list[dict]:
    """从 Excel 内容 JSON 字符串解析出列结构列表，供前端展示。内容为空或无效时返回 []。"""
    df = content_to_dataframe(content or "{}")
    if df.empty:
        return []
    return load_schema(df)
