from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import ENV
from app.database import init_db
from app.response import ApiResponse, register_exception_handler, success
from app.routers import auth as auth_router
from app.routers import chart as chart_router
from app.routers import data_sources as data_sources_router
from app.routers import databases as databases_router
from app.routers import email_auth as email_auth_router
from app.routers import event_log as event_log_router
from app.routers import files as files_router
from app.routers import insight as insight_router
from app.routers import table as table_router
from app.routers import user_profile as user_profile_router
from app.routers import users as users_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="DataDeepInsightApi",
    description="纯 API 项目，Python 3.12 + FastAPI + SQLModel + SQLite",
    lifespan=lifespan,
)
register_exception_handler(app)

# ✅ 加上 CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8080",  # 前端地址
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router, prefix="/api")
app.include_router(email_auth_router.router, prefix="/api")
app.include_router(chart_router.router, prefix="/api")
app.include_router(data_sources_router.router, prefix="/api")
app.include_router(databases_router.router, prefix="/api")
app.include_router(event_log_router.router, prefix="/api")
app.include_router(users_router.router, prefix="/api")
app.include_router(users_router.current_user_router, prefix="/api")
app.include_router(table_router.router, prefix="/api")
app.include_router(files_router.router, prefix="/api")
app.include_router(insight_router.router, prefix="/api")
app.include_router(user_profile_router.router, prefix="/api")


@app.get("/health")
def health():
    return success(data={"status": "ok", "env": ENV})