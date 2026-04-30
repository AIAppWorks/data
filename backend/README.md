# DataDeepInsightApi

基于 Python 3.12 + FastAPI + SQLModel + SQLite 3.x 的纯 API 项目，默认端口 8090，支持环境：`prod`、`dev`。

## 本地运行

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
ENV=dev PORT=8090 python run.py
# 或
uvicorn app.main:app --host 0.0.0.0 --port 8090 --reload
```

## 部署脚本 deploy.sh

执行后将从 `git@github.com:weiwenwang/DataDeepInsightApi.git` 拉取代码并重启服务，应用日志按天写入 `logs/app_YYYY-MM-DD.log`。

```bash
# 开发环境（默认）
./deploy.sh

# 生产环境
ENV=prod ./deploy.sh

# 指定端口
PORT=8090 ENV=prod ./deploy.sh
```

可选：部署到其他目录并自动 clone 仓库：

```bash
DEPLOY_DIR=/opt/DataDeepInsightApi ./deploy.sh
```

## API

- `GET /health` — 健康检查，返回 `{"status":"ok","env":"dev"}`

### 应用行为表 event_log 写入

- **POST /api/event-log** — 写入一条行为记录

请求体（JSON）：

| 字段       | 类型   | 必填 | 说明 |
|------------|--------|------|------|
| user_id    | string | 是   | 用户标识 |
| event_time | string (ISO datetime) | 否 | 不传则用服务器当前时间 |
| ip         | string | 否   | 不传则从请求头/连接取客户端 IP |
| s1, s2, s3, s4 | string | 否 | 自定义文本字段 |

示例：

```bash
curl -X POST http://localhost:8090/api/event-log \
  -H "Content-Type: application/json" \
  -d '{"user_id":"user_001","s1":"page_view","s2":"home"}'
```

## 表结构 event_log

| 列名       | 类型      | 说明 |
|------------|-----------|------|
| id         | INTEGER   | 主键，自增 |
| user_id    | TEXT      | 用户 ID |
| event_time | DATETIME  | 行为时间 |
| ip         | TEXT      | 客户端 IP |
| s1, s2, s3, s4 | TEXT  | 自定义文本（可空） |


# 操作sqlite3
```
sqlite3 /Users/www1/code/python/DataDeepInsightApi/data_dev.db

-- 看所有表
.tables

-- 看 event_log 表结构
.schema event_log

-- 查全部（最多 20 行）
SELECT * FROM event_log LIMIT 20;

-- 按条件查
SELECT * FROM event_log WHERE user_id = 'user_001';
SELECT * FROM event_log WHERE date(event_time) = date('now');
```

ALTER TABLE files
ADD COLUMN analysis_markdown TEXT;

ALTER TABLE files
ADD COLUMN analysis_time DATETIME;
