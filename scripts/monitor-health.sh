#!/bin/bash

# 日本金融项目健康监控脚本
# 定期检查服务状态并发送告警

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 配置
PROJECT_ROOT="/root/日本金融项目"
LOG_FILE="$PROJECT_ROOT/logs/health-monitor.log"
ALERT_LOG="$PROJECT_ROOT/logs/alerts.log"
CHECK_INTERVAL=60  # 检查间隔（秒）

# 服务配置
declare -A SERVICES=(
    ["jp-financial-frontend"]="http://localhost:8084"
    ["jp-financial-backend"]="http://localhost:8090/health"
    ["jp-crypto-data-service"]="http://localhost:8093/health"
    ["jp-stock-data-api"]="http://localhost:8094/health"
    ["jp-crypto-news-agent"]="http://localhost:8091/health"
    ["jp-stock-news-agent"]="http://localhost:8092/health"
)

# 后台服务（无HTTP端点）
BACKGROUND_SERVICES=(
    "jp-crypto-data-agent"
    "jp-stock-data-collector"
)

# 日志函数
log_with_timestamp() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log_info() {
    log_with_timestamp "[INFO] $1"
}

log_success() {
    log_with_timestamp "[SUCCESS] $1"
}

log_warning() {
    log_with_timestamp "[WARNING] $1"
}

log_error() {
    log_with_timestamp "[ERROR] $1"
}

log_alert() {
    local message="[$(date '+%Y-%m-%d %H:%M:%S')] [ALERT] $1"
    echo "$message" | tee -a "$ALERT_LOG"
    log_error "$1"
}

# 创建日志目录
create_log_dirs() {
    mkdir -p "$(dirname "$LOG_FILE")"
    mkdir -p "$(dirname "$ALERT_LOG")"
}

# 检查PM2服务状态
check_pm2_service() {
    local service_name="$1"
    local status=$(pm2 describe "$service_name" 2>/dev/null | grep -o "status.*online\|status.*stopped\|status.*errored" | head -1)
    
    if [[ "$status" == *"online"* ]]; then
        return 0
    else
        return 1
    fi
}

# 检查HTTP服务健康状态
check_http_health() {
    local service_name="$1"
    local url="$2"
    local timeout=10
    
    if curl -s --max-time "$timeout" "$url" > /dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# 检查单个服务
check_service() {
    local service_name="$1"
    local url="${SERVICES[$service_name]:-}"
    
    # 首先检查PM2状态
    if ! check_pm2_service "$service_name"; then
        log_alert "服务 $service_name PM2状态异常"
        return 1
    fi
    
    # 如果有HTTP端点，检查HTTP健康状态
    if [ -n "$url" ]; then
        if ! check_http_health "$service_name" "$url"; then
            log_alert "服务 $service_name HTTP健康检查失败 ($url)"
            return 1
        fi
    fi
    
    return 0
}

# 检查后台服务
check_background_service() {
    local service_name="$1"
    
    if ! check_pm2_service "$service_name"; then
        log_alert "后台服务 $service_name PM2状态异常"
        return 1
    fi
    
    return 0
}

# 自动重启服务
auto_restart_service() {
    local service_name="$1"
    log_warning "尝试自动重启服务: $service_name"
    
    if pm2 restart "$service_name" 2>/dev/null; then
        log_info "服务 $service_name 重启成功"
        sleep 10  # 等待服务启动
        
        # 重新检查
        if check_service "$service_name" || check_background_service "$service_name"; then
            log_success "服务 $service_name 重启后恢复正常"
            return 0
        else
            log_alert "服务 $service_name 重启后仍然异常"
            return 1
        fi
    else
        log_alert "服务 $service_name 重启失败"
        return 1
    fi
}

# 检查系统资源
check_system_resources() {
    # 检查内存使用率
    local memory_usage=$(free | grep Mem | awk '{printf "%.1f", $3/$2 * 100.0}')
    if (( $(echo "$memory_usage > 90" | bc -l) )); then
        log_warning "内存使用率过高: ${memory_usage}%"
    fi
    
    # 检查磁盘使用率
    local disk_usage=$(df / | tail -1 | awk '{print $5}' | sed 's/%//')
    if [ "$disk_usage" -gt 90 ]; then
        log_warning "磁盘使用率过高: ${disk_usage}%"
    fi
    
    # 检查CPU负载
    local cpu_load=$(uptime | awk -F'load average:' '{print $2}' | awk '{print $1}' | sed 's/,//')
    local cpu_cores=$(nproc)
    if (( $(echo "$cpu_load > $cpu_cores * 2" | bc -l) )); then
        log_warning "CPU负载过高: $cpu_load (核心数: $cpu_cores)"
    fi
}

# 生成健康报告
generate_health_report() {
    local report_file="$PROJECT_ROOT/logs/health-report-$(date +%Y%m%d-%H%M%S).txt"
    
    {
        echo "日本金融项目健康检查报告"
        echo "生成时间: $(date)"
        echo "========================================"
        echo ""
        
        echo "PM2服务状态:"
        pm2 list | grep -E "(jp-|Name)"
        echo ""
        
        echo "系统资源使用情况:"
        echo "内存使用: $(free -h | grep Mem | awk '{print $3 "/" $2}')"
        echo "磁盘使用: $(df -h / | tail -1 | awk '{print $3 "/" $2 " (" $5 ")"}')"
        echo "CPU负载: $(uptime | awk -F'load average:' '{print $2}')"
        echo ""
        
        echo "最近的告警日志:"
        if [ -f "$ALERT_LOG" ]; then
            tail -20 "$ALERT_LOG"
        else
            echo "无告警记录"
        fi
    } > "$report_file"
    
    log_info "健康报告已生成: $report_file"
}

# 执行完整健康检查
run_health_check() {
    log_info "开始健康检查..."
    
    local failed_services=()
    local total_services=0
    local healthy_services=0
    
    # 检查HTTP服务
    for service_name in "${!SERVICES[@]}"; do
        total_services=$((total_services + 1))
        if check_service "$service_name"; then
            log_success "服务 $service_name 健康"
            healthy_services=$((healthy_services + 1))
        else
            failed_services+=("$service_name")
            # 尝试自动重启
            auto_restart_service "$service_name"
        fi
    done
    
    # 检查后台服务
    for service_name in "${BACKGROUND_SERVICES[@]}"; do
        total_services=$((total_services + 1))
        if check_background_service "$service_name"; then
            log_success "后台服务 $service_name 健康"
            healthy_services=$((healthy_services + 1))
        else
            failed_services+=("$service_name")
            # 尝试自动重启
            auto_restart_service "$service_name"
        fi
    done
    
    # 检查系统资源
    check_system_resources
    
    # 输出检查结果
    log_info "健康检查完成: $healthy_services/$total_services 服务正常"
    
    if [ ${#failed_services[@]} -gt 0 ]; then
        log_alert "异常服务: ${failed_services[*]}"
        return 1
    else
        log_success "所有服务运行正常"
        return 0
    fi
}

# 监控模式
monitor_mode() {
    log_info "启动监控模式，检查间隔: ${CHECK_INTERVAL}秒"
    
    while true; do
        run_health_check
        sleep "$CHECK_INTERVAL"
    done
}

# 显示帮助信息
show_help() {
    echo "日本金融项目健康监控脚本"
    echo ""
    echo "用法: $0 [命令]"
    echo ""
    echo "命令:"
    echo "  check       执行一次健康检查"
    echo "  monitor     启动持续监控模式"
    echo "  report      生成健康报告"
    echo "  logs        查看监控日志"
    echo "  alerts      查看告警日志"
    echo "  help        显示此帮助信息"
    echo ""
}

# 主函数
main() {
    create_log_dirs
    
    case "${1:-}" in
        "check")
            run_health_check
            ;;
        "monitor")
            monitor_mode
            ;;
        "report")
            generate_health_report
            ;;
        "logs")
            if [ -f "$LOG_FILE" ]; then
                tail -50 "$LOG_FILE"
            else
                echo "监控日志文件不存在"
            fi
            ;;
        "alerts")
            if [ -f "$ALERT_LOG" ]; then
                tail -50 "$ALERT_LOG"
            else
                echo "告警日志文件不存在"
            fi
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