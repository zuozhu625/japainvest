#!/bin/bash

# 快速修复脚本 - 解决常见的PM2部署问题
# 作者: AI Assistant
# 版本: 1.0

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

APP_NAME="jp-financial-frontend"
PORT=8084
PROJECT_DIR="/root/日本金融项目"

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 快速诊断并修复
quick_fix() {
    log_info "🔧 开始快速修复..."
    
    cd "$PROJECT_DIR"
    
    # 1. 强制停止所有相关进程
    log_info "停止所有相关进程..."
    pm2 delete "$APP_NAME" 2>/dev/null || true
    pkill -f "node.*$PORT" 2>/dev/null || true
    pkill -f "astro.*$PORT" 2>/dev/null || true
    
    # 强制杀死占用端口的进程
    local pids=$(lsof -ti :$PORT 2>/dev/null || true)
    if [ -n "$pids" ]; then
        log_warning "强制杀死占用端口的进程: $pids"
        echo "$pids" | xargs -r kill -9 2>/dev/null || true
    fi
    
    # 等待端口释放
    log_info "等待端口释放..."
    sleep 3
    
    # 2. 清理缓存
    log_info "清理缓存..."
    rm -rf dist .astro node_modules/.cache 2>/dev/null || true
    
    # 3. 重新构建
    log_info "重新构建项目..."
    if ! npm run build; then
        log_error "构建失败"
        exit 1
    fi
    
    # 4. 启动服务
    log_info "启动服务..."
    if [ -f "ecosystem.config.js" ]; then
        pm2 start ecosystem.config.js --env production
    else
        HOST=0.0.0.0 PORT=$PORT pm2 start dist/server/entry.mjs --name "$APP_NAME"
    fi
    
    # 5. 验证
    sleep 5
    if pm2 list | grep -q "$APP_NAME.*online" && lsof -i :$PORT >/dev/null 2>&1; then
        log_success "🎉 快速修复成功！"
        log_info "服务地址: http://localhost:$PORT"
        pm2 list | grep "$APP_NAME"
    else
        log_error "快速修复失败，请使用 ./pm2-monitor.sh diagnose 进行详细诊断"
        exit 1
    fi
}

# 主函数
main() {
    echo -e "${BLUE}=== PM2快速修复工具 ===${NC}"
    echo ""
    
    quick_fix
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
