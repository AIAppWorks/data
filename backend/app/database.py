"""数据库引擎与会话。"""
from sqlmodel import Session, create_engine

from app.config import DB_PATH
from app.models.data_source import DataSource  # noqa: F401
from app.models.event_log import EventLog  # noqa: F401
from app.models.file import File  # noqa: F401
from app.models.llm_chat_log import LlmChatLog  # noqa: F401
from app.models.user import User  # noqa: F401 - 用于 create_all 发现表
from app.models.user_model import UserModel  # noqa: F401

engine = create_engine(DB_PATH, echo=False)


def get_session():
    with Session(engine) as session:
        yield session


def init_db():
    from sqlmodel import SQLModel
    SQLModel.metadata.create_all(engine)
