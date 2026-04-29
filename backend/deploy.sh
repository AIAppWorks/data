#!/usr/bin/env bash
# DataDeepInsightApi 部署脚本
# 从 GitHub 拉取代码并重启服务，日志按天写入 logs/app_YYYY-MM-DD.log

set -e

REPO="git@github.com:weiwenwang/DataDeepInsightApi.git"
ENV="${ENV:-dev}"
PORT="${PORT:-8090}"
# 部署目录（脚本所在目录的上级，或可通过 DEPLOY_DIR 覆盖）
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="${DEPLOY_DIR:-$SCRIPT_DIR}"
LOG_DIR="${DEPLOY_DIR}/logs"
PID_FILE="${DEPLOY_DIR}/.api.pid"

mkdir -p "$LOG_DIR"

# 按天生成日志文件名
LOG_FILE="${LOG_DIR}/app_$(date +%Y-%m-%d).log"

log_info() {
  echo "[$(date +%Y-%m-%dT%H:%M:%S)] $*" | tee -a "$LOG_FILE"
}

# 若 DEPLOY_DIR 与脚本目录不同，则认为是“安装到别处”，需要 clone；否则在项目内 git pull
if [ "$DEPLOY_DIR" != "$SCRIPT_DIR" ]; then
  if [ ! -d "${DEPLOY_DIR}/.git" ]; then
    log_info "Clone repo to $DEPLOY_DIR"
    git clone "$REPO" "$DEPLOY_DIR"
    cd "$DEPLOY_DIR"
  else
    cd "$DEPLOY_DIR"
    log_info "Pull latest from $REPO"
    git pull --ff-only
  fi
else
  cd "$DEPLOY_DIR"
  if [ -d .git ]; then
    log_info "Pull latest"
    git pull --ff-only || true
  fi
fi

# 使用当前 shell 的 python3，建议 3.12
if ! command -v python3 &>/dev/null; then
  log_info "ERROR: python3 not found"
  exit 1
fi

# 可选：使用虚拟环境
VENV_DIR="${DEPLOY_DIR}/.venv"
if [ -d "$VENV_DIR" ]; then
  log_info "Activate venv: $VENV_DIR"
  # shellcheck source=/dev/null
  source "${VENV_DIR}/bin/activate"
fi

pip install -q -r requirements.txt

# 结束已在监听 PORT 的旧进程
OLD_PID=""
if [ -f "$PID_FILE" ]; then
  OLD_PID=$(cat "$PID_FILE")
  if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" 2>/dev/null; then
    log_info "Stopping old process $OLD_PID"
    kill "$OLD_PID" 2>/dev/null || true
    sleep 2
    kill -9 "$OLD_PID" 2>/dev/null || true
  fi
  rm -f "$PID_FILE"
fi

# 若未通过 PID 文件找到，再按端口查
LISTEN_PID=$(lsof -ti ":$PORT" 2>/dev/null || true)
if [ -n "$LISTEN_PID" ]; then
  log_info "Kill process(es) on port $PORT: $LISTEN_PID"
  echo "$LISTEN_PID" | xargs kill 2>/dev/null || true
  sleep 2
  echo "$LISTEN_PID" | xargs kill -9 2>/dev/null || true
fi

export ENV
export PORT
log_info "Starting API (ENV=$ENV, PORT=$PORT), log: $LOG_FILE"
nohup python3 -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT" >> "$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"
log_info "Started with PID $(cat "$PID_FILE")"
