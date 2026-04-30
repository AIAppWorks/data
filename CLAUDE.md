# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with this repository.

## Project Overview

**DataDeepInsight** — a data analysis & insight platform with a React frontend and FastAPI backend. Users upload Excel data files, get AI-powered analysis reports (via LLM + PandasAI), and can chat with their data in natural language.

The repo contains two apps:
- `backend/` — FastAPI API server (Python 3.12 + SQLModel + SQLite)
- `frontend/` — React SPA (Vite + Tailwind CSS + FortuneSheet spreadsheet)

## Backend (FastAPI)

**Directory:** `backend/`

### Key Commands

```bash
cd backend

# Python interpreter
backend/.venv/bin/python

# Activate venv
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Run dev server (port 8090)
ENV=dev PORT=8090 python run.py
# or with hot reload
uvicorn app.main:app --host 0.0.0.0 --port 8090 --reload

# Production
ENV=prod ./deploy.sh
```

### Database

SQLite database at `backend/data_{env}.db` (dev/prod). Tables auto-created from SQLModel definitions on startup.

```bash
# Open SQLite CLI
sqlite3 backend/data_dev.db

# Useful commands
.tables                    -- 列出所有表
.schema event_log          -- 查看表结构
SELECT * FROM event_log LIMIT 20;  -- 查询数据
```

### Architecture

```
backend/app/
├── main.py          # FastAPI app entry, mounts all routers
├── config.py        # Environment config (ENV, DB, API keys, JWT, SMTP)
├── database.py      # SQLModel engine + session + init_db (create_all)
├── deps.py          # JWT auth dependency: get_current_user, current_user_id
├── response.py      # Unified response format: { code, message, data }
├── schema.py        # Excel content → DataFrame → column type inference
├── storage.py       # Local file storage (JSON files on disk)
├── json_util.py     # JSON serialization utilities
├── pandasai_llm.py  # PandasAI + LiteLLM integration
├── models/          # SQLModel table definitions
│   ├── user.py          # users table + auth request schemas
│   ├── file.py          # files table (metadata; content stored as JSON on disk)
│   ├── data_source.py   # data_sources table (MySQL/PostgreSQL connections)
│   ├── event_log.py     # event_log table (user behavior tracking)
│   ├── user_model.py    # User-defined model configurations
│   └── llm_chat_log.py  # LLM chat history logging
└── routers/         # API route handlers (all under /api prefix)
    ├── auth.py           # GitHub OAuth 2.0 login flow
    ├── email_auth.py     # Email registration, login, password reset
    ├── users.py          # User registration, file-tree CRUD
    ├── user_profile.py   # User model configs, token usage
    ├── files.py          # File CRUD (content stored on disk)
    ├── table.py          # Database table content & schema (read-only)
    ├── data_sources.py   # External data source management
    ├── databases.py      # Database connection proxy
    ├── insight.py        # AI insight: async analyze + chat (PandasAI)
    ├── chart.py          # Chart series computation (pandas + SQL)
    └── event_log.py      # Behavior event logging
```

### Auth Flow

- **GitHub OAuth**: `GET /api/auth/github` → 302 to GitHub → callback at `/api/auth/callback` → 302 back with `token=<jwt>`
- **Email auth**: Register/login via `POST /api/auth/email/*` endpoints, returns JWT in response body
- All business endpoints require `Authorization: Bearer <JWT>` header
- JWT payload contains `user_id` (email) or `github_id` (GitHub login)
- JWT config: `JWT_SECRET`, `JWT_EXPIRE_HOURS` in `backend/app/config.py`

### Response Format

All endpoints return: `{ "code": 0, "message": "success", "data": <payload> }`
Errors: `{ "code": <HTTP status>, "message": "<detail>", "data": null }`

### Environment Variables

See `backend/app/config.py` for all config. Key ones:
- `ENV` — `dev` or `prod`
- `DASHSCOPE_API_KEY` — Qwen LLM for insight generation
- `OPENAI_API_KEY` — ChatGPT for PandasAI chat
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` — OAuth
- `SMTP_*` — Email auth (registration, password reset)
- `JWT_SECRET` — JWT signing key

## Frontend (React + Vite)

**Directory:** `frontend/`

### Key Commands

```bash
cd frontend
npm install

# Dev server (port 8080 by default)
npm run dev

# Build
npm run build          # production
npm run build:test     # test environment
npm run preview        # preview build
```

### Architecture

```
frontend/src/
├── App.jsx            # Routes + AuthProvider (OAuth2 PKCE + guest tokens)
├── main.jsx           # Entry point
├── index.css          # Tailwind styles
├── config/env.js      # Environment config (API base URL)
├── utils/
│   ├── api.js         # All API client functions (auth, files, insight, chart, etc.)
│   └── fileTreeApi.js # File tree manipulation helpers
├── hooks/
│   └── useAuth.js     # Auth state management, guest token, login modal
├── components/
│   ├── Layout/            # Main app layout wrapper
│   ├── UploadPage/        # Main upload & analysis page
│   ├── LoginModal/        # Auth modal (GitHub + email login/register)
│   ├── AuthCard/          # Auth form card component
│   ├── AppHeader/         # Top navigation header
│   ├── StepIndicator/     # Multi-step upload flow
│   ├── DataInputArea/     # Excel data input (FortuneSheet)
│   └── UploadOptions/     # Upload method selection
└── pages/
    ├── LoginPage.jsx      # Dedicated login page
    ├── ConfigPage.jsx     # User profile / model config
    └── TokenUsagePage.jsx # Token usage history
```

### Frontend API Client

All backend communication is in `frontend/src/utils/api.js`:
- Token stored in `localStorage` as `token`
- Guest tokens flagged with `is_guest = 1` in localStorage
- 401 responses automatically redirect to `/login`
- API base URL from env: `VITE_API_BASE_URL`

### Key Dependencies

- `@fortune-sheet/react` — Spreadsheet UI (like Excel in browser)
- `react-router-dom` — Client-side routing
- `react-oauth2-pkce` — GitHub OAuth flow
- `echarts` + `echarts-for-react` — Charts
- `react-markdown` — AI insight report rendering
- `react-arborist` — Draggable file tree
- `i18next` / `react-i18next` — Internationalization

## API Documentation

Full API docs in `backend/API.md` and `frontend/docs/`. Key endpoints:

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/auth/github | Initiate GitHub login (302) |
| GET | /api/auth/callback | OAuth callback (302) |
| POST | /api/auth/email/register | Email registration |
| POST | /api/auth/email/login | Email login |
| POST | /api/files | Create file |
| GET | /api/files/{id} | Get file with content & schema |
| PATCH | /api/files/{id} | Update file content |
| DELETE | /api/files/{id} | Delete file |
| GET | /api/user/file-tree | Get user's directory tree |
| PUT | /api/user/file-tree | Update directory tree |
| POST | /api/data-sources | Add external data source |
| POST | /api/insight/analyze | AI insight (async + polling) |
| POST | /api/insight/chat | Natural language Q&A (PandasAI) |
| POST | /api/chart/series | Compute chart series data |
| POST | /api/event-log | Log user behavior |
