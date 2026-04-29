#!/bin/bash

# =================================================================
# 项目自动化部署脚本 (放在项目根目录下运行版本)
# =================================================================

# --- 1. 基础配置 ---
# 自动获取脚本所在目录为项目根目录
PROJECT_DIR=$(cd $(dirname $0); pwd)
NGINX_USER="nginx"
# 请确保这里的分支名和你 git branch 看到的一致（master 或 main）
GIT_BRANCH="master"
START_TIME=$(date +%s)

# 定义颜色输出
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}>>>>>> 正在启动自动化部署流程... <<<<<<${NC}"
echo -e "${YELLOW}当前项目路径: $PROJECT_DIR${NC}"

# --- 2. 进入目录 ---
cd $PROJECT_DIR

# --- 3. 获取最新代码 ---
echo -e "${GREEN}步骤 1: 正在拉取远程代码...${NC}"

# 核心改进：先强制撤销 package-lock.json 的本地改动
git checkout package-lock.json
sudo chown -R admin:admin /home/admin/datadeepinsight

# 注意：如果脚本本身也被修改了，git pull 可能会报错。
# 如果有冲突，建议先手动执行 git stash
git pull origin $GIT_BRANCH
if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Git pull 失败。${NC}"
    exit 1
fi

# --- 4. 构建 ---
echo -e "${GREEN}步骤 2: 正在构建 (npm run build)...${NC}"
npm install && npm run build
if [ $? -ne 0 ]; then
    echo -e "${RED}❌ 构建失败！${NC}"
    exit 1
fi

# --- 5. 权限修复 ---
echo -e "${GREEN}步骤 3: 修复权限...${NC}"
sudo chmod +x /home/admin
sudo chmod +x $PROJECT_DIR
sudo chown -R $NGINX_USER:$NGINX_USER "$PROJECT_DIR/dist"
sudo chmod -R 755 "$PROJECT_DIR/dist"

# --- 6. Nginx ---
echo -e "${GREEN}步骤 4: 重载 Nginx...${NC}"
sudo nginx -t && sudo systemctl reload nginx

echo -e "${GREEN}✅ 部署成功! (${DURATION}秒)${NC}"