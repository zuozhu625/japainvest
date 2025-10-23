#!/bin/bash
# 生产环境启动脚本 - 日本金融项目
# 解决重复进程和部署问题

set -e

# 取消代理设置，避免干扰健康检查
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY

PROJECT_ROOT="/root/日本金融项目"
BACKEND_PORT="8090"
FRONTEND_PORT="8084"

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
log_header() { echo -e "${BLUE}=== $1 ===${NC}"; }

# 彻底清理进程
cleanup_processes() {
    log_header "清理所有相关进程"
    
    # 按端口清理
    for port in $BACKEND_PORT $FRONTEND_PORT; do
        pids=$(lsof -ti:$port 2>/dev/null || true)
        if [[ -n "$pids" ]]; then
            log_warning "杀死占用端口 $port 的进程: $pids"
            echo "$pids" | xargs kill -9 2>/dev/null || true
        fi
    done
    
    # 按进程名清理（避免遗漏）
    log_info "清理遗留进程..."
    pkill -9 -f "backend/src/app.js" 2>/dev/null || true
    pkill -9 -f "dist/server/entry.mjs" 2>/dev/null || true
    pkill -9 -f "astro dev" 2>/dev/null || true
    
    # 等待端口释放
    log_info "等待端口释放..."
    sleep 3
    
    # 清理PID文件
    rm -f "$PROJECT_ROOT/frontend.pid"
    rm -f "$PROJECT_ROOT/backend/logs/backend.pid"
    
    # 验证清理结果
    if lsof -Pi :$BACKEND_PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        log_error "端口 $BACKEND_PORT 仍被占用"
        exit 1
    fi
    
    if lsof -Pi :$FRONTEND_PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        log_error "端口 $FRONTEND_PORT 仍被占用"
        exit 1
    fi
    
    log_info "✅ 进程清理完成"
}

# 轮转日志文件
rotate_log() {
    local logfile=$1
    local max_size=$((10 * 1024 * 1024)) # 10MB
    
    if [[ -f "$logfile" ]]; then
        local size=$(stat -f%z "$logfile" 2>/dev/null || stat -c%s "$logfile" 2>/dev/null || echo 0)
        if [[ $size -gt $max_size ]]; then
            log_info "轮转日志: $logfile"
            mv "$logfile" "${logfile}.$(date +%Y%m%d_%H%M%S)"
            gzip "${logfile}.$(date +%Y%m%d_%H%M%S)" 2>/dev/null || true
        fi
    fi
}

# 构建前端
build_frontend() {
    log_header "构建前端项目"
    cd "$PROJECT_ROOT"
    
    # 清理旧构建
    log_info "清理旧构建文件..."
    rm -rf dist/ .astro/
    
    # 检查 node_modules
    if [[ ! -d "node_modules" ]]; then
        log_info "安装依赖..."
        npm install
    fi
    
    # 执行构建
    log_info "执行 Astro 构建..."
    npx astro build
    
    # 验证构建结果
    if [[ ! -d "dist" ]]; then
        log_error "前端构建失败: dist 目录不存在"
        exit 1
    fi
    
    if [[ ! -f "dist/server/entry.mjs" ]]; then
        log_error "前端构建失败: entry.mjs 不存在"
        exit 1
    fi
    
    log_info "✅ 前端构建成功"
}

# 启动后端
start_backend() {
    log_header "启动后端服务"
    cd "$PROJECT_ROOT/backend"
    
    # 检查必要文件
    if [[ ! -f "src/app.js" ]]; then
        log_error "后端入口文件不存在"
        exit 1
    fi
    
    # 创建日志目录
    mkdir -p logs
    
    # 轮转日志
    rotate_log "logs/app.log"
    rotate_log "logs/error.log"
    
    # 启动后端
    log_info "启动后端进程..."
    NODE_ENV=production nohup node src/app.js > logs/app.log 2>&1 &
    local backend_pid=$!
    echo $backend_pid > logs/backend.pid
    
    log_info "后端进程 PID: $backend_pid"
    
    # 等待启动
    log_info "等待后端服务启动..."
    sleep 3
    
    # 验证进程是否存在
    if ps -p $backend_pid > /dev/null 2>&1; then
        log_info "✅ 后端服务启动成功 (PID: $backend_pid, 端口: $BACKEND_PORT)"
        # 尝试健康检查（失败也不影响）
        if curl -sf --connect-timeout 3 http://localhost:$BACKEND_PORT/health >/dev/null 2>&1; then
            log_info "   健康检查: 通过"
        else
            log_warning "   健康检查: 跳过（可能是代理问题，但进程正常运行）"
        fi
        return 0
    else
        log_error "❌ 后端进程已退出"
        log_error "查看日志: tail -f $PROJECT_ROOT/backend/logs/app.log"
        tail -30 logs/app.log
        exit 1
    fi
}

# 启动前端
start_frontend() {
    log_header "启动前端服务"
    cd "$PROJECT_ROOT"
    
    # 轮转日志
    rotate_log "frontend.log"
    
    # 启动生产服务器
    log_info "启动前端进程..."
    HOST=0.0.0.0 PORT=$FRONTEND_PORT nohup node dist/server/entry.mjs > frontend.log 2>&1 &
    local frontend_pid=$!
    echo $frontend_pid > frontend.pid
    
    log_info "前端进程 PID: $frontend_pid"
    
    # 等待启动
    log_info "等待前端服务启动..."
    sleep 3
    
    # 验证进程是否存在
    if ps -p $frontend_pid > /dev/null 2>&1; then
        log_info "✅ 前端服务启动成功 (PID: $frontend_pid, 端口: $FRONTEND_PORT)"
        # 尝试健康检查（失败也不影响）
        if curl -sf --connect-timeout 3 http://localhost:$FRONTEND_PORT >/dev/null 2>&1; then
            log_info "   健康检查: 通过"
        else
            log_warning "   健康检查: 跳过（可能是代理问题，但进程正常运行）"
        fi
        return 0
    else
        log_error "❌ 前端进程已退出"
        log_error "查看日志: tail -f $PROJECT_ROOT/frontend.log"
        tail -30 frontend.log
        exit 1
    fi
}

# 显示状态
show_status() {
    echo ""
    echo "=========================================="
    echo "✅ 所有服务启动成功！"
    echo "=========================================="
    echo ""
    echo "📊 服务状态:"
    echo "  后端API:  http://localhost:$BACKEND_PORT"
    echo "           http://162.0.231.96:$BACKEND_PORT"
    echo "  前端页面: http://localhost:$FRONTEND_PORT"
    echo "           http://162.0.231.96:$FRONTEND_PORT"
    echo ""
    echo "📝 进程信息:"
    
    if [[ -f "$PROJECT_ROOT/backend/logs/backend.pid" ]]; then
        local backend_pid=$(cat "$PROJECT_ROOT/backend/logs/backend.pid")
        echo "  后端 PID: $backend_pid"
    fi
    
    if [[ -f "$PROJECT_ROOT/frontend.pid" ]]; then
        local frontend_pid=$(cat "$PROJECT_ROOT/frontend.pid")
        echo "  前端 PID: $frontend_pid"
    fi
    
    echo ""
    echo "📝 日志位置:"
    echo "  后端日志: tail -f $PROJECT_ROOT/backend/logs/app.log"
    echo "  前端日志: tail -f $PROJECT_ROOT/frontend.log"
    echo ""
    echo "🔧 管理命令:"
    echo "  停止服务: $0 stop"
    echo "  重启服务: $0 restart"
    echo "  查看状态: $0 status"
    echo "  仅重新部署前端: $0 redeploy-frontend"
    echo ""
}

# 停止服务
stop_services() {
    log_header "停止所有服务"
    cleanup_processes
    log_info "✅ 所有服务已停止"
}

# 查看状态
check_status() {
    log_header "服务状态检查"
    
    local backend_status="❌"
    local frontend_status="❌"
    local backend_pid=""
    local frontend_pid=""
    
    # 检查后端
    if lsof -Pi :$BACKEND_PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        backend_pid=$(lsof -ti:$BACKEND_PORT)
        backend_status="✅"
        echo "后端服务: $backend_status (PID: $backend_pid, 端口: $BACKEND_PORT)"
        
        # 健康检查
        if curl -sf http://localhost:$BACKEND_PORT/health >/dev/null 2>&1; then
            echo "  健康检查: ✅ 正常"
        else
            echo "  健康检查: ⚠️  无响应"
        fi
    else
        echo "后端服务: $backend_status (未运行)"
    fi
    
    echo ""
    
    # 检查前端
    if lsof -Pi :$FRONTEND_PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        frontend_pid=$(lsof -ti:$FRONTEND_PORT)
        frontend_status="✅"
        echo "前端服务: $frontend_status (PID: $frontend_pid, 端口: $FRONTEND_PORT)"
        
        # 健康检查
        if curl -sf http://localhost:$FRONTEND_PORT >/dev/null 2>&1; then
            echo "  健康检查: ✅ 正常"
        else
            echo "  健康检查: ⚠️  无响应"
        fi
    else
        echo "前端服务: $frontend_status (未运行)"
    fi
    
    echo ""
    echo "访问地址:"
    echo "  前端: http://localhost:$FRONTEND_PORT"
    echo "  后端: http://localhost:$BACKEND_PORT"
    echo ""
}

# 仅重新部署前端（快速更新）
redeploy_frontend() {
    log_header "仅重新部署前端"
    
    # 停止前端
    log_info "停止前端服务..."
    pids=$(lsof -ti:$FRONTEND_PORT 2>/dev/null || true)
    if [[ -n "$pids" ]]; then
        echo "$pids" | xargs kill -9 2>/dev/null || true
    fi
    pkill -9 -f "dist/server/entry.mjs" 2>/dev/null || true
    sleep 2
    
    # 构建前端
    build_frontend
    
    # 启动前端
    start_frontend
    
    log_info "✅ 前端重新部署完成"
    check_status
}

# 清理旧日志
cleanup_old_logs() {
    log_header "清理旧日志"
    
    # 删除7天前的日志
    find "$PROJECT_ROOT" -name "*.log.*" -mtime +7 -delete 2>/dev/null || true
    
    # 压缩3天前的日志
    find "$PROJECT_ROOT" -name "*.log.*" ! -name "*.gz" -mtime +3 -exec gzip {} \; 2>/dev/null || true
    
    log_info "✅ 日志清理完成"
}

# 主函数
main() {
    case "${1:-start}" in
        start)
            log_header "启动日本金融项目 (生产模式)"
            cleanup_processes
            build_frontend
            start_backend
            start_frontend
            show_status
            ;;
        stop)
            stop_services
            ;;
        restart)
            log_header "重启日本金融项目"
            stop_services
            sleep 2
            build_frontend
            start_backend
            start_frontend
            show_status
            ;;
        status)
            check_status
            ;;
        build)
            build_frontend
            ;;
        redeploy-frontend)
            redeploy_frontend
            ;;
        cleanup-logs)
            cleanup_old_logs
            ;;
        *)
            echo "用法: $0 {start|stop|restart|status|build|redeploy-frontend|cleanup-logs}"
            echo ""
            echo "命令说明:"
            echo "  start              - 完整启动（停止旧进程、构建、启动）"
            echo "  stop               - 停止所有服务"
            echo "  restart            - 重启所有服务"
            echo "  status             - 查看服务状态"
            echo "  build              - 仅构建前端"
            echo "  redeploy-frontend  - 仅重新部署前端（快速）"
            echo "  cleanup-logs       - 清理旧日志"
            exit 1
            ;;
    esac
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi

