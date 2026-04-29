"""PandasAI + LiteLLM 配置：用于对文件数据做自然语言问答。"""
import logging
import numpy as np
import litellm
import pandasai as pai
from pandasai import SmartDataframe
from pandasai_litellm.litellm import LiteLLM
from pandasai.core.response.number import NumberResponse
from pandasai.core.response.string import StringResponse
from sqlmodel import Session

from app.config import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL
from app.database import engine
from app.models.llm_chat_log import LlmChatLog

# 默认使用的模型（OpenAI 兼容）
PANDASAI_MODEL = "gpt-4o-mini"
LLM_MODEL_NAME = "dashscope/qwen-max"

_llm = None


def convert_numpy(obj):
    if isinstance(obj, np.integer):
        return int(obj)
    if isinstance(obj, np.floating):
        return float(obj)
    if isinstance(obj, dict):
        return {k: convert_numpy(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [convert_numpy(v) for v in obj]
    return obj

def convert_pandasai_response(resp):
    """
    将 PandasAI 返回的 Response 对象转换为原生 Python 类型
    """
    if isinstance(resp, NumberResponse):
        return int(resp.value)  # 如果你希望返回整数
    if isinstance(resp, StringResponse):
        return str(resp.value)
    # 递归处理 dict/list
    if isinstance(resp, dict):
        return {k: convert_pandasai_response(v) for k, v in resp.items()}
    if isinstance(resp, list):
        return [convert_pandasai_response(v) for v in resp]
    # 其他类型直接返回
    return resp


# --- Token 统计：由 LiteLLM 回调写入 usage_tracker，主流程只负责把「打印用的」同一份数据写入 llm_chat_log ---
usage_tracker = {"prompt": 0, "completion": 0, "total": 0}


def token_counter_callback(kwargs, completion_response, start_time, end_time):
    """LiteLLM 回调：仅把 API 返回的 usage 写入 usage_tracker，供主流程打印并落库。"""
    global usage_tracker
    usage = completion_response.get("usage", {}) or {}
    usage_tracker["prompt"] += usage.get("prompt_tokens", 0) or 0
    usage_tracker["completion"] += usage.get("completion_tokens", 0) or 0
    usage_tracker["total"] += usage.get("total_tokens", 0) or 0


litellm.success_callback = [token_counter_callback]


def get_pandasai_llm():
    """获取 PandasAI 使用的 LLM 实例"""
    global _llm
    if not DASHSCOPE_API_KEY:
        return None
    if _llm is None:
        _llm = LiteLLM(
            model=LLM_MODEL_NAME,
            api_key=DASHSCOPE_API_KEY,
            base_url=DASHSCOPE_BASE_URL,
        )
        pai.config.set({"llm": _llm})
    return _llm
def _save_llm_chat_log(
    *,
    user_id: str | None = None,
    file_id: str | None = None,
    question: str,
    answer,
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    total_tokens: int = 0,
) -> None:
    """将大模型交互记录写入 llm_chat_log 表。"""
    logger = logging.getLogger(__name__)
    print("[llm_chat_log] _save_llm_chat_log 被调用, user_id=%r, file_id=%r, prompt_tokens=%s, completion_tokens=%s, total_tokens=%s"
          % (user_id, file_id, prompt_tokens, completion_tokens, total_tokens))

    if answer is None:
        answer_str = None
    elif isinstance(answer, (dict, list)):
        import json
        answer_str = json.dumps(answer, ensure_ascii=False)[:65535]
    else:
        answer_str = str(answer)[:65535]
    print("[llm_chat_log] answer_str 长度: %s" % (len(answer_str) if answer_str else 0))

    try:
        row = LlmChatLog(
            user_id=user_id or None,
            file_id=file_id or None,
            question=question[:65535] if question else "",
            answer=answer_str,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            model=LLM_MODEL_NAME,
        )
        print("[llm_chat_log] 已构造 LlmChatLog 行，准备 session.add")
        with Session(engine) as session:
            session.add(row)
            print("[llm_chat_log] session.add 完成，准备 commit")
            session.commit()
        print("[llm_chat_log] commit 成功，已写入 llm_chat_log 表")
    except Exception as e:
        print("[llm_chat_log] 写入失败: %s" % e)
        logger.exception("llm_chat_log 写入失败: %s", e)


def chat_with_dataframe(
    df,
    question: str,
    *,
    user_id: str | None = None,
    file_id: str | None = None,
):
    global usage_tracker
    usage_tracker = {"prompt": 0, "completion": 0, "total": 0}

    llm = get_pandasai_llm()
    if llm is None:
        raise RuntimeError("DASHSCOPE_API_KEY not set; cannot use PandasAI chat")

    pai.config.set({"llm": llm})

    smart_df = SmartDataframe(df)
    ret = smart_df.chat(question)
    ret_safe = convert_pandasai_response(ret)

    prompt_tokens = usage_tracker["prompt"]
    completion_tokens = usage_tracker["completion"]
    total_tokens = usage_tracker["total"]

    print("\n" + "=" * 40)
    print("📊 Token 消耗统计:")
    print(f"   - Prompt Tokens:     {prompt_tokens}")
    print(f"   - Completion Tokens: {completion_tokens}")
    print(f"   - Total Tokens:      {total_tokens}")
    print("=" * 40 + "\n")
    print(f"Question: {question}\nAnswer: {ret_safe}", type(ret_safe))

    # 把和上面 print 相同的内容写入 llm_chat_log
    _save_llm_chat_log(
        user_id=user_id,
        file_id=file_id,
        question=question,
        answer=ret_safe,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=total_tokens,
    )

    return ret_safe