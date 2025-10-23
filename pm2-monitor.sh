#!/bin/bash

# PM2进程监控和诊断工具
# 作者: AI Assistant
# 版本: 1.0
# 日期: 2025-10-21

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# 配置
APP_NAME="jp-financial-frontend"
PORT=8084
PROJECT_DIR="/root/日本金融项目"

# 显示帮助信息
show_help() {
    echo -e "${BLUE}PM2进程监控和诊断工具${NC}"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  status      显示详细状态报告"
    echo "  diagnose    执行全面诊断"
    echo "  logs        显示实时日志"
    echo "  restart     安全重启服务"
    echo "  cleanup     清理僵尸进程"
    echo "  monitor     持续监控模式"
    echo "  health      健康检查"
    echo "  help        显示此帮助信息"
    echo ""
}

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $(date '+%H:%M:%S') - $1"
}

log_success() {
    echo -e "${GREEN}[OK]${NC} $(date '+%H:%M:%S') - $1"
}

log_warning() {
    echo -e "${YELLOW}[WARN]${NC} $(date '+%H:%M:%S') - $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%H:%M:%S') - $1"
}

# 显示状态报告
show_status() {
    echo -e "${CYAN}=== PM2进程状态报告 ===${NC}"
    echo ""
    
    # PM2进程列表
    echo -e "${BLUE}📋 PM2进程列表:${NC}"
    pm2 list
    echo ""
    
    # 特定应用状态
    echo -e "${BLUE}🎯 应用 '$APP_NAME' 详细状态:${NC}"
    if pm2 list | grep -q "$APP_NAME"; then
        pm2 show "$APP_NAME"
    else
        log_error "应用 '$APP_NAME' 未找到"
    fi
    echo ""
    
    # 端口占用情况
    echo -e "${BLUE}🔌 端口 $PORT 占用情况:${NC}"
    if lsof -i :$PORT 2>/dev/null; then
        log_success "端口 $PORT 正在被使用"
    else
        log_warning "端口 $PORT 未被占用"
    fi
    echo ""
    
    # 系统资源使用
    echo -e "${BLUE}💻 系统资源使用:${NC}"
    echo "内存使用:"
    free -h
    echo ""
    echo "CPU负载:"
    uptime
    echo ""
    
    # 磁盘空间
    echo -e "${BLUE}💾 磁盘空间:${NC}"
    df -h "$PROJECT_DIR"
    echo ""
}

# 执行诊断
run_diagnosis() {
    echo -e "${CYAN}=== 全面诊断报告 ===${NC}"
    echo ""
    
    # 1. 检查PM2状态
    echo -e "${BLUE}1. PM2服务状态检查${NC}"
    if pm2 ping; then
        log_success "PM2守护进程运行正常"
    else
        log_error "PM2守护进程异常"
    fi
    echo ""
    
    # 2. 检查应用进程
    echo -e "${BLUE}2. 应用进程检查${NC}"
    if pm2 list | grep -q "$APP_NAME.*online"; then
        log_success "应用进程在线"
        
        # 获取进程详情
        local pid=$(pm2 list | grep "$APP_NAME" | awk '{print $10}' | head -1)
        if [ -n "$pid" ] && [ "$pid" != "N/A" ]; then
            echo "进程PID: $pid"
            echo "进程启动时间: $(ps -o lstart= -p $pid 2>/dev/null || echo '未知')"
            echo "内存使用: $(ps -o rss= -p $pid 2>/dev/null | awk '{print $1/1024 " MB"}' || echo '未知')"
            echo "CPU使用: $(ps -o %cpu= -p $pid 2>/dev/null || echo '未知')%"
        fi
    else
        log_error "应用进程离线或不存在"
    fi
    echo ""
    
    # 3. 端口检查
    echo -e "${BLUE}3. 端口连接检查${NC}"
    if netstat -tlnp | grep ":$PORT "; then
        log_success "端口 $PORT 正在监听"
    else
        log_error "端口 $PORT 未监听"
    fi
    echo ""
    
    # 4. HTTP服务检查
    echo -e "${BLUE}4. HTTP服务检查${NC}"
    local http_status=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "http://localhost:$PORT" 2>/dev/null || echo "000")
    if [ "$http_status" = "200" ]; then
        log_success "HTTP服务响应正常 (状态码: $http_status)"
    else
        log_error "HTTP服务异常 (状态码: $http_status)"
    fi
    echo ""
    
    # 5. 日志文件检查
    echo -e "${BLUE}5. 日志文件检查${NC}"
    cd "$PROJECT_DIR"
    if [ -d "logs" ]; then
        echo "日志目录存在，文件列表:"
        ls -la logs/
        echo ""
        echo "最近的错误日志:"
        if [ -f "logs/frontend-error.log" ]; then
            tail -5 logs/frontend-error.log 2>/dev/null || echo "无错误日志"
        else
            echo "错误日志文件不存在"
        fi
    else
        log_warning "日志目录不存在"
    fi
    echo ""
    
    # 6. 构建文件检查
    echo -e "${BLUE}6. 构建文件检查${NC}"
    if [ -f "dist/server/entry.mjs" ]; then
        log_success "构建文件存在"
        echo "文件大小: $(ls -lh dist/server/entry.mjs | awk '{print $5}')"
        echo "修改时间: $(ls -l dist/server/entry.mjs | awk '{print $6, $7, $8}')"
    else
        log_error "构建文件不存在"
    fi
    echo ""
    
    # 7. 僵尸进程检查
    echo -e "${BLUE}7. 僵尸进程检查${NC}"
    local zombie_count=$(ps aux | awk '$8 ~ /^Z/ { count++ } END { print count+0 }')
    if [ "$zombie_count" -gt 0 ]; then
        log_warning "发现 $zombie_count 个僵尸进程"
        ps aux | awk '$8 ~ /^Z/ { print $2, $11 }'
    else
        log_success "未发现僵尸进程"
    fi
    echo ""
}

# 显示实时日志
show_logs() {
    echo -e "${CYAN}=== 实时日志监控 ===${NC}"
    echo "按 Ctrl+C 退出"
    echo ""
    
    if pm2 list | grep -q "$APP_NAME"; then
        pm2 logs "$APP_NAME" --lines 50
    else
        log_error "应用 '$APP_NAME' 未运行"
    fi
}

# 安全重启
safe_restart() {
    echo -e "${CYAN}=== 安全重启服务 ===${NC}"
    
    if pm2 list | grep -q "$APP_NAME"; then
        log_info "正在重启应用 '$APP_NAME'..."
        pm2 restart "$APP_NAME"
        
        # 等待重启完成
        sleep 5
        
        # 检查重启结果
        if pm2 list | grep -q "$APP_NAME.*online"; then
            log_success "应用重启成功"
        else
            log_error "应用重启失败"
        fi
    else
        log_error "应用 '$APP_NAME' 未运行，无法重启"
    fi
}

# 清理僵尸进程
cleanup_zombies() {
    echo -e "${CYAN}=== 清理僵尸进程 ===${NC}"
    
    # 查找相关的僵尸进程
    local zombie_pids=$(ps aux | awk '$8 ~ /^Z/ && ($11 ~ /node/ || $11 ~ /astro/) { print $2 }')
    
    if [ -n "$zombie_pids" ]; then
        log_info "发现相关僵尸进程: $zombie_pids"
        for pid in $zombie_pids; do
            log_info "尝试清理僵尸进程 PID: $pid"
            kill -9 "$pid" 2>/dev/null || true
        done
        log_success "僵尸进程清理完成"
    else
        log_success "未发现需要清理的僵尸进程"
    fi
    
    # 清理占用端口的进程
    local port_pids=$(lsof -ti :$PORT 2>/dev/null || true)
    if [ -n "$port_pids" ]; then
        log_info "检查端口 $PORT 占用进程..."
        for pid in $port_pids; do
            local process_name=$(ps -p "$pid" -o comm= 2>/dev/null || echo "unknown")
            if [ "$process_name" != "node" ] || ! pm2 list | grep -q "$pid"; then
                log_warning "发现非PM2管理的进程占用端口: PID=$pid, NAME=$process_name"
                read -p "是否杀死此进程? (y/N): " -n 1 -r
                echo
                if [[ $REPLY =~ ^[Yy]$ ]]; then
                    kill -TERM "$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
                    log_info "已杀死进程 $pid"
                fi
            fi
        done
    fi
}

# 持续监控模式
monitor_mode() {
    echo -e "${CYAN}=== 持续监控模式 ===${NC}"
    echo "每10秒刷新一次，按 Ctrl+C 退出"
    echo ""
    
    while true; do
        clear
        echo -e "${CYAN}=== PM2监控面板 - $(date) ===${NC}"
        echo ""
        
        # 简化的状态显示
        if pm2 list | grep -q "$APP_NAME"; then
            local status=$(pm2 list | grep "$APP_NAME" | awk '{print $10}')
            local memory=$(pm2 list | grep "$APP_NAME" | awk '{print $11}')
            local cpu=$(pm2 list | grep "$APP_NAME" | awk '{print $9}')
            local restarts=$(pm2 list | grep "$APP_NAME" | awk '{print $8}')
            
            echo -e "状态: ${GREEN}$status${NC}"
            echo -e "内存: $memory"
            echo -e "CPU: $cpu"
            echo -e "重启次数: $restarts"
        else
            echo -e "状态: ${RED}离线${NC}"
        fi
        
        echo ""
        
        # 端口检查
        if lsof -i :$PORT >/dev/null 2>&1; then
            echo -e "端口 $PORT: ${GREEN}监听中${NC}"
        else
            echo -e "端口 $PORT: ${RED}未监听${NC}"
        fi
        
        # HTTP检查
        local http_status=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 "http://localhost:$PORT" 2>/dev/null || echo "000")
        if [ "$http_status" = "200" ]; then
            echo -e "HTTP服务: ${GREEN}正常 ($http_status)${NC}"
        else
            echo -e "HTTP服务: ${RED}异常 ($http_status)${NC}"
        fi
        
        echo ""
        echo "最近日志:"
        if [ -f "$PROJECT_DIR/logs/frontend-out.log" ]; then
            tail -3 "$PROJECT_DIR/logs/frontend-out.log" 2>/dev/null | sed 's/^/  /'
        fi
        
        sleep 10
    done
}

# 健康检查
health_check() {
    echo -e "${CYAN}=== 健康检查 ===${NC}"
    
    local score=0
    local max_score=5
    
    # 1. PM2进程检查
    if pm2 list | grep -q "$APP_NAME.*online"; then
        log_success "✓ PM2进程在线"
        ((score++))
    else
        log_error "✗ PM2进程离线"
    fi
    
    # 2. 端口监听检查
    if lsof -i :$PORT >/dev/null 2>&1; then
        log_success "✓ 端口监听正常"
        ((score++))
    else
        log_error "✗ 端口未监听"
    fi
    
    # 3. HTTP响应检查
    local http_status=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "http://localhost:$PORT" 2>/dev/null || echo "000")
    if [ "$http_status" = "200" ]; then
        log_success "✓ HTTP响应正常"
        ((score++))
    else
        log_error "✗ HTTP响应异常 ($http_status)"
    fi
    
    # 4. 进程稳定性检查
    if pm2 list | grep -q "$APP_NAME.*online"; then
        log_success "✓ 进程运行稳定"
        ((score++))
    else
        log_error "✗ 进程状态异常"
    fi
    
    # 5. 服务可访问性检查
    local response_time=$(curl -o /dev/null -s -w "%{time_total}" --max-time 5 "http://localhost:$PORT" 2>/dev/null || echo "999")
    if (( $(echo "$response_time < 3.0" | bc -l) )); then
        log_success "✓ 响应时间正常 (${response_time}s)"
        ((score++))
    else
        log_warning "⚠ 响应时间较慢 (${response_time}s)"
    fi
    
    echo ""
    echo -e "健康评分: ${BLUE}$score/$max_score${NC}"
    
    if [ "$score" -eq "$max_score" ]; then
        echo -e "整体状态: ${GREEN}优秀${NC} 🎉"
    elif [ "$score" -ge 3 ]; then
        echo -e "整体状态: ${YELLOW}良好${NC} 👍"
    else
        echo -e "整体状态: ${RED}需要关注${NC} ⚠️"
    fi
}

# 主函数
main() {
    case "${1:-help}" in
        "status")
            show_status
            ;;
        "diagnose")
            run_diagnosis
            ;;
        "logs")
            show_logs
            ;;
        "restart")
            safe_restart
            ;;
        "cleanup")
            cleanup_zombies
            ;;
        "monitor")
            monitor_mode
            ;;
        "health")
            health_check
            ;;
        "help"|*)
            show_help
            ;;
    esac
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
