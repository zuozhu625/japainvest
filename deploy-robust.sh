#!/bin/bash

# 健壮的PM2部署脚本 - 解决进程管理问题
# 作者: AI Assistant
# 版本: 2.0
# 日期: 2025-10-21

set -e  # 遇到错误立即退出

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
PROJECT_DIR="/root/日本金融项目"
APP_NAME="jp-financial-frontend"
PORT=8084
MAX_WAIT_TIME=30
HEALTH_CHECK_RETRIES=5

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    if ! command -v pm2 &> /dev/null; then
        log_error "PM2 未安装，请先安装: npm install -g pm2"
        exit 1
    fi
    
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装"
        exit 1
    fi
    
    if ! command -v lsof &> /dev/null; then
        log_error "lsof 未安装，请安装: apt-get install lsof"
        exit 1
    fi
    
    log_success "依赖检查通过"
}

# 强制清理所有相关进程
force_cleanup() {
    log_info "开始强制清理进程..."
    
    # 1. 停止PM2管理的进程
    if pm2 list | grep -q "$APP_NAME"; then
        log_info "停止PM2进程: $APP_NAME"
        pm2 delete "$APP_NAME" 2>/dev/null || true
        sleep 2
    fi
    
    # 2. 查找并杀死占用端口的进程
    local pids=$(lsof -ti :$PORT 2>/dev/null || true)
    if [ -n "$pids" ]; then
        log_warning "发现占用端口 $PORT 的进程: $pids"
        for pid in $pids; do
            log_info "杀死进程 PID: $pid"
            kill -TERM "$pid" 2>/dev/null || true
            sleep 1
            # 如果进程仍然存在，强制杀死
            if kill -0 "$pid" 2>/dev/null; then
                log_warning "进程 $pid 未响应TERM信号，使用KILL信号"
                kill -KILL "$pid" 2>/dev/null || true
            fi
        done
    fi
    
    # 3. 杀死所有相关的node进程
    log_info "清理相关Node.js进程..."
    pkill -f "astro.*$PORT" 2>/dev/null || true
    pkill -f "node.*$PORT" 2>/dev/null || true
    pkill -f "entry.mjs" 2>/dev/null || true
    
    # 4. 等待端口释放
    log_info "等待端口 $PORT 释放..."
    local wait_count=0
    while lsof -i :$PORT >/dev/null 2>&1; do
        if [ $wait_count -ge $MAX_WAIT_TIME ]; then
            log_error "端口 $PORT 在 $MAX_WAIT_TIME 秒后仍被占用"
            lsof -i :$PORT
            exit 1
        fi
        sleep 1
        ((wait_count++))
        echo -n "."
    done
    echo ""
    
    log_success "进程清理完成"
}

# 清理缓存和临时文件
cleanup_cache() {
    log_info "清理缓存和临时文件..."
    
    cd "$PROJECT_DIR"
    
    # 清理构建缓存
    rm -rf dist .astro node_modules/.cache 2>/dev/null || true
    
    # 清理PM2日志（保留最近的）
    if [ -d "logs" ]; then
        find logs -name "*.log" -mtime +7 -delete 2>/dev/null || true
    fi
    
    # 清理临时文件
    rm -rf /tmp/astro-* 2>/dev/null || true
    
    log_success "缓存清理完成"
}

# 构建项目
build_project() {
    log_info "开始构建项目..."
    
    cd "$PROJECT_DIR"
    
    # 检查package.json
    if [ ! -f "package.json" ]; then
        log_error "package.json 不存在"
        exit 1
    fi
    
    # 安装依赖（如果需要）
    if [ ! -d "node_modules" ] || [ "package.json" -nt "node_modules" ]; then
        log_info "安装/更新依赖..."
        npm ci --production=false
    fi
    
    # 构建项目
    log_info "执行构建..."
    if ! npm run build; then
        log_error "构建失败"
        exit 1
    fi
    
    # 验证构建产物
    if [ ! -f "dist/server/entry.mjs" ]; then
        log_error "构建产物不存在: dist/server/entry.mjs"
        exit 1
    fi
    
    log_success "项目构建完成"
}

# 启动服务
start_service() {
    log_info "启动服务..."
    
    cd "$PROJECT_DIR"
    
    # 确保日志目录存在
    mkdir -p logs
    
    # 使用ecosystem.config.js启动
    if [ -f "ecosystem.config.js" ]; then
        log_info "使用 ecosystem.config.js 启动服务"
        pm2 start ecosystem.config.js --env production
    else
        log_info "使用默认配置启动服务"
        HOST=0.0.0.0 PORT=$PORT pm2 start dist/server/entry.mjs --name "$APP_NAME"
    fi
    
    log_success "服务启动命令执行完成"
}

# 健康检查
health_check() {
    log_info "执行健康检查..."
    
    local retry_count=0
    local max_retries=$HEALTH_CHECK_RETRIES
    
    while [ $retry_count -lt $max_retries ]; do
        log_info "健康检查尝试 $((retry_count + 1))/$max_retries"
        
        # 检查PM2进程状态
        if ! pm2 list | grep -q "$APP_NAME.*online"; then
            log_warning "PM2进程未在线"
            ((retry_count++))
            sleep 3
            continue
        fi
        
        # 检查端口监听
        if ! lsof -i :$PORT | grep -q LISTEN; then
            log_warning "端口 $PORT 未监听"
            ((retry_count++))
            sleep 3
            continue
        fi
        
        # 检查HTTP响应
        if curl -f -s --max-time 10 "http://localhost:$PORT" > /dev/null; then
            log_success "健康检查通过"
            return 0
        else
            log_warning "HTTP响应检查失败"
            ((retry_count++))
            sleep 3
        fi
    done
    
    log_error "健康检查失败，最大重试次数已达到"
    return 1
}

# 显示部署状态
show_status() {
    log_info "部署状态报告"
    echo "=================================="
    
    # PM2状态
    echo "PM2进程状态:"
    pm2 list | grep "$APP_NAME" || echo "未找到PM2进程"
    
    echo ""
    echo "端口监听状态:"
    lsof -i :$PORT || echo "端口未被监听"
    
    echo ""
    echo "最近的日志:"
    if [ -f "logs/frontend-combined.log" ]; then
        tail -5 logs/frontend-combined.log
    elif [ -f "logs/frontend-out.log" ]; then
        tail -5 logs/frontend-out.log
    else
        echo "未找到日志文件"
    fi
    
    echo "=================================="
}

# 回滚函数
rollback() {
    log_error "部署失败，执行回滚..."
    
    # 停止失败的进程
    pm2 delete "$APP_NAME" 2>/dev/null || true
    
    # 这里可以添加回滚到上一个版本的逻辑
    # 例如：恢复备份的dist目录
    
    log_info "回滚完成"
    exit 1
}

# 主函数
main() {
    log_info "开始健壮部署流程..."
    
    # 设置错误处理
    trap rollback ERR
    
    # 执行部署步骤
    check_dependencies
    force_cleanup
    cleanup_cache
    build_project
    start_service
    
    # 等待服务启动
    sleep 5
    
    # 健康检查
    if health_check; then
        show_status
        log_success "🎉 部署成功完成！"
        log_info "服务地址: http://localhost:$PORT"
    else
        log_error "健康检查失败，部署可能有问题"
        show_status
        exit 1
    fi
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
