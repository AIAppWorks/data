"""应用配置：支持 prod / dev 环境。"""
import os
from pathlib import Path

ENV = os.getenv("ENV", "dev")
DEBUG = ENV == "dev"
PORT = int(os.getenv("PORT", "8090"))
# SQLite 数据库路径（可按环境区分）
DB_PATH = os.getenv("DATABASE_URL", f"sqlite:///./data_{ENV}.db")

# 项目根与目录
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEMO_DIR = PROJECT_ROOT / "demo"

# 文件内容存本地磁盘（按 file_id 存为 JSON 文件）
FILES_STORAGE_DIR = PROJECT_ROOT / "storage" / "files"

# 千问（通义）：DashScope OpenAI 兼容接口
DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "")
DASHSCOPE_BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1"


# ChatGPT（OpenAI）
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")

# GitHub OAuth 2.0（登录）
GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID", "")
GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET", "")
# 站点根 URL，用于拼 redirect_uri 与登录后跳转（如 https://www.datadeepinsight.com）
SITE_URL = os.getenv("SITE_URL", "https://www.datadeepinsight.com")
# 登录成功后跳转的前端地址（可带 path，如 https://www.datadeepinsight.com/dashboard）
REDIRECT_AFTER_LOGIN = os.getenv("REDIRECT_AFTER_LOGIN", "https://datadeepinsight.com/login")

# 登录态 JWT（GitHub 登录后颁发）
JWT_SECRET = os.getenv("JWT_SECRET", "")
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "24"))

# Email SMTP（邮箱注册/找回密码）
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM_ADDR = os.getenv("SMTP_FROM_ADDR", "")
SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
