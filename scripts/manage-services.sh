#!/bin/bash

# 日本金融项目服务管理脚本
# 提供启动、停止、重启、状态查看等功能

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 项目路径
PROJECT_ROOT="/root/日本金融项目"

# 服务列表
SERVICES=(
    "jp-financial-frontend"
    "jp-financial-backend"
    "jp-crypto-data-service"
    "jp-crypto-data-agent"
    "jp-stock-data-api"
    "jp-stock-data-collector"
    "jp-crypto-news-agent"
    "jp-stock-news-agent"
)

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

# 检查PM2是否安装
check_pm2() {
    if ! command -v pm2 &> /dev/null; then
        log_error "PM2 未安装，请先安装 PM2"
        exit 1
    fi
}

# 启动所有服务
start_all() {
    log_info "启动所有日本金融项目服务..."
    cd "$PROJECT_ROOT"
    pm2 start ecosystem.config.js
    pm2 save
    log_success "所有服务已启动"
}

# 停止所有服务
stop_all() {
    log_info "停止所有日本金融项目服务..."
    for service in "${SERVICES[@]}"; do
        pm2 stop "$service" 2>/dev/null || true
    done
    log_success "所有服务已停止"
}

# 重启所有服务
restart_all() {
    log_info "重启所有日本金融项目服务..."
    for service in "${SERVICES[@]}"; do
        pm2 restart "$service" 2>/dev/null || true
    done
    log_success "所有服务已重启"
}

# 删除所有服务
delete_all() {
    log_warning "删除所有日本金融项目服务..."
    for service in "${SERVICES[@]}"; do
        pm2 delete "$service" 2>/dev/null || true
    done
    log_success "所有服务已删除"
}

# 启动单个服务
start_service() {
    local service_name="$1"
    if [[ " ${SERVICES[*]} " =~ " $service_name " ]]; then
        log_info "启动服务: $service_name"
        pm2 start "$service_name"
        log_success "服务 $service_name 已启动"
    else
        log_error "未知服务: $service_name"
        show_available_services
    fi
}

# 停止单个服务
stop_service() {
    local service_name="$1"
    if [[ " ${SERVICES[*]} " =~ " $service_name " ]]; then
        log_info "停止服务: $service_name"
        pm2 stop "$service_name"
        log_success "服务 $service_name 已停止"
    else
        log_error "未知服务: $service_name"
        show_available_services
    fi
}

# 重启单个服务
restart_service() {
    local service_name="$1"
    if [[ " ${SERVICES[*]} " =~ " $service_name " ]]; then
        log_info "重启服务: $service_name"
        pm2 restart "$service_name"
        log_success "服务 $service_name 已重启"
    else
        log_error "未知服务: $service_name"
        show_available_services
    fi
}

# 显示可用服务
show_available_services() {
    echo ""
    log_info "可用服务列表:"
    for service in "${SERVICES[@]}"; do
        echo "  - $service"
    done
    echo ""
}

# 显示服务状态
show_status() {
    log_info "日本金融项目服务状态:"
    echo ""
    pm2 list | grep -E "(jp-|Name)" || echo "没有运行的服务"
    echo ""
}

# 显示详细状态
show_detailed_status() {
    log_info "详细服务状态:"
    echo ""
    for service in "${SERVICES[@]}"; do
        echo "=== $service ==="
        pm2 describe "$service" 2>/dev/null || echo "服务未运行"
        echo ""
    done
}

# 查看日志
show_logs() {
    local service_name="$1"
    if [ -z "$service_name" ]; then
        log_info "显示所有服务日志..."
        pm2 logs --lines 50
    elif [[ " ${SERVICES[*]} " =~ " $service_name " ]]; then
        log_info "显示服务 $service_name 的日志..."
        pm2 logs "$service_name" --lines 50
    else
        log_error "未知服务: $service_name"
        show_available_services
    fi
}

# 监控服务
monitor_services() {
    log_info "启动服务监控..."
    pm2 monit
}

# 健康检查
health_check() {
    log_info "执行健康检查..."
    local failed_services=()
    
    for service in "${SERVICES[@]}"; do
        if pm2 describe "$service" 2>/dev/null | grep -q "online"; then
            log_success "$service 运行正常"
        else
            log_error "$service 未运行或状态异常"
            failed_services+=("$service")
        fi
    done
    
    if [ ${#failed_services[@]} -eq 0 ]; then
        log_success "所有服务健康检查通过"
        return 0
    else
        log_error "以下服务存在问题: ${failed_services[*]}"
        return 1
    fi
}

# 显示帮助信息
show_help() {
    echo "日本金融项目服务管理脚本"
    echo ""
    echo "用法: $0 [命令] [服务名]"
    echo ""
    echo "命令:"
    echo "  start [service]     启动所有服务或指定服务"
    echo "  stop [service]      停止所有服务或指定服务"
    echo "  restart [service]   重启所有服务或指定服务"
    echo "  delete              删除所有服务"
    echo "  status              显示服务状态"
    echo "  detailed-status     显示详细服务状态"
    echo "  logs [service]      查看日志"
    echo "  monitor             启动监控界面"
    echo "  health              执行健康检查"
    echo "  services            显示可用服务列表"
    echo "  help                显示此帮助信息"
    echo ""
    show_available_services
}

# 主函数
main() {
    check_pm2
    
    case "${1:-}" in
        "start")
            if [ -n "${2:-}" ]; then
                start_service "$2"
            else
                start_all
            fi
            ;;
        "stop")
            if [ -n "${2:-}" ]; then
                stop_service "$2"
            else
                stop_all
            fi
            ;;
        "restart")
            if [ -n "${2:-}" ]; then
                restart_service "$2"
            else
                restart_all
            fi
            ;;
        "delete")
            delete_all
            ;;
        "status")
            show_status
            ;;
        "detailed-status")
            show_detailed_status
            ;;
        "logs")
            show_logs "${2:-}"
            ;;
        "monitor")
            monitor_services
            ;;
        "health")
            health_check
            ;;
        "services")
            show_available_services
            ;;
        "help"|"--help"|"-h")
            show_help
            ;;
        *)
            log_error "未知命令: ${1:-}"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

# 执行主函数
main "$@"