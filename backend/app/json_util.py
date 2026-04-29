"""JSON 序列化兼容：将 datetime / pandas.Timestamp / numpy 转为可序列化类型。"""
import json
from datetime import date, datetime
from typing import Any


def json_serial_default(obj: Any) -> Any:
    """供 json.dumps(default=...) 使用，处理 Timestamp/datetime/numpy 等类型。"""
    if obj is None:
        return None
    if isinstance(obj, (datetime, date)) or (hasattr(obj, "isoformat") and callable(getattr(obj, "isoformat"))):
        return obj.isoformat()
    if hasattr(obj, "item") and callable(getattr(obj, "item")):
        try:
            return obj.item()
        except (ValueError, TypeError):
            return str(obj)
    if hasattr(obj, "tolist") and callable(getattr(obj, "tolist")):
        return obj.tolist()
    raise TypeError(f"Object of type {obj.__class__.__name__} is not JSON serializable")


def safe_json_dumps(obj: Any, **kwargs: Any) -> str:
    """与 json.dumps 相同，但 default=json_serial_default，避免 Timestamp/datetime 报错。"""
    kwargs.setdefault("ensure_ascii", False)
    return json.dumps(obj, default=json_serial_default, **kwargs)
