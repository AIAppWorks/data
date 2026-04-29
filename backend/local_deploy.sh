#!/bin/bash

set -e
set -x

echo "===== 激活虚拟环境 ====="
source .venv/bin/activate

echo "===== 启动DataDeepInsightApi服务 ====="
ENV=dev PORT=8090 uvicorn app.main:app --reload --host 0.0.0.0 --port 8090

echo "===== 服务已停止 ====="
