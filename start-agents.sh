#!/bin/bash

# 智能体启动脚本
# 统一管理所有智能体服务

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 项目配置
PROJECT_DIR="/root/日本金融项目"
BACKEND_DIR="$PROJECT_DIR/backend"
AGENTS_DIR="$BACKEND_DIR/langchain/agents"

# 日志函数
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

# 检查项目目录
check_project() {
    log_info "检查项目目录..."
    
    if [ ! -d "$PROJECT_DIR" ]; then
        log_error "项目目录不存在：$PROJECT_DIR"
        exit 1
    fi
    
    if [ ! -d "$AGENTS_DIR" ]; then
        log_error "智能体目录不存在：$AGENTS_DIR"
        exit 1
    fi
    
    log_success "项目目录检查通过"
}

# 检查Node.js
check_node() {
    log_info "检查Node.js..."
    
    if ! command -v node &> /dev/null; then
        log_error "Node.js未安装"
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        log_error "Node.js版本过低，需要18+，当前版本：$(node --version)"
        exit 1
    fi
    
    log_success "Node.js版本检查通过：$(node --version)"
}

# 检查依赖
check_dependencies() {
    log_info "检查依赖..."
    
    cd "$BACKEND_DIR"
    
    if [ ! -d "node_modules" ]; then
        log_info "安装依赖..."
        npm install
    fi
    
    log_success "依赖检查完成"
}

# 启动智能体
start_agents() {
    log_info "启动智能体服务..."
    
    cd "$AGENTS_DIR"
    
    # 检查智能体脚本是否存在
    if [ ! -f "start-all-agents.js" ]; then
        log_error "智能体启动脚本不存在"
        exit 1
    fi
    
    # 启动所有智能体
    log_info "启动所有智能体..."
    node start-all-agents.js &
    
    # 等待启动
    sleep 3
    
    # 检查进程
    if pgrep -f "start-all-agents.js" > /dev/null; then
        log_success "智能体服务启动成功"
    else
        log_error "智能体服务启动失败"
        exit 1
    fi
}

# 显示状态
show_status() {
    log_success "智能体服务已启动！"
    echo ""
    echo "=========================================="
    echo "🤖 智能体服务状态"
    echo "=========================================="
    echo "📁 智能体目录: $AGENTS_DIR"
    echo "🚀 启动脚本: start-all-agents.js"
    echo "📊 进程状态:"
    pgrep -f "start-all-agents.js" && echo "  ✅ 主管理器运行中" || echo "  ❌ 主管理器未运行"
    pgrep -f "crypto-news-agent" && echo "  ✅ 数字货币智能体运行中" || echo "  ❌ 数字货币智能体未运行"
    pgrep -f "stock-news-agent" && echo "  ✅ 股票智能体运行中" || echo "  ❌ 股票智能体未运行"
    echo "=========================================="
    echo ""
    echo "📋 管理命令:"
    echo "  查看进程: ps aux | grep agent"
    echo "  查看日志: tail -f $AGENTS_DIR/logs/*.log"
    echo "  停止服务: pkill -f 'start-all-agents.js'"
    echo "  重启服务: $0 restart"
    echo ""
}

# 停止智能体
stop_agents() {
    log_info "停止智能体服务..."
    
    # 停止主管理器
    pkill -f "start-all-agents.js" || true
    
    # 停止单个智能体
    pkill -f "crypto-news-agent" || true
    pkill -f "stock-news-agent" || true
    
    sleep 2
    
    log_success "智能体服务已停止"
}

# 重启智能体
restart_agents() {
    log_info "重启智能体服务..."
    stop_agents
    sleep 2
    start_agents
    show_status
}

# 主函数
main() {
    case "${1:-start}" in
        "start")
            echo "=========================================="
            echo "🚀 启动智能体服务"
            echo "=========================================="
            check_project
            check_node
            check_dependencies
            start_agents
            show_status
            ;;
        "stop")
            echo "=========================================="
            echo "🛑 停止智能体服务"
            echo "=========================================="
            stop_agents
            ;;
        "restart")
            echo "=========================================="
            echo "🔄 重启智能体服务"
            echo "=========================================="
            restart_agents
            ;;
        "status")
            echo "=========================================="
            echo "📊 智能体服务状态"
            echo "=========================================="
            show_status
            ;;
        *)
            echo "用法: $0 {start|stop|restart|status}"
            echo ""
            echo "命令说明:"
            echo "  start   - 启动智能体服务（默认）"
            echo "  stop    - 停止智能体服务"
            echo "  restart - 重启智能体服务"
            echo "  status  - 查看服务状态"
            exit 1
            ;;
    esac
}

# 执行主函数
main "$@"
