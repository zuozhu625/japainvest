#!/bin/bash

# 市场分析调度器管理脚本

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 显示帮助信息
show_help() {
    echo -e "${BLUE}市场分析调度器管理脚本${NC}"
    echo ""
    echo "用法: $0 [命令]"
    echo ""
    echo "可用命令:"
    echo -e "  ${GREEN}start${NC}     - 启动调度器"
    echo -e "  ${GREEN}stop${NC}      - 停止调度器"
    echo -e "  ${GREEN}restart${NC}   - 重启调度器"
    echo -e "  ${GREEN}status${NC}    - 查看调度器状态"
    echo -e "  ${GREEN}logs${NC}      - 查看调度器日志"
    echo -e "  ${GREEN}run${NC}       - 手动执行一次分析"
    echo -e "  ${GREEN}install${NC}   - 安装依赖"
    echo -e "  ${GREEN}help${NC}      - 显示此帮助信息"
    echo ""
    echo "示例:"
    echo "  $0 start     # 启动调度器"
    echo "  $0 status    # 查看状态"
    echo "  $0 logs      # 查看日志"
}

# 检查PM2是否安装
check_pm2() {
    if ! command -v pm2 &> /dev/null; then
        echo -e "${RED}❌ PM2 未安装，正在安装...${NC}"
        npm install -g pm2
        if [ $? -ne 0 ]; then
            echo -e "${RED}❌ PM2 安装失败${NC}"
            exit 1
        fi
        echo -e "${GREEN}✅ PM2 安装成功${NC}"
    fi
}

# 启动调度器
start_scheduler() {
    echo -e "${BLUE}🚀 正在启动市场分析调度器...${NC}"
    
    check_pm2
    
    # 检查是否已经在运行
    if pm2 list | grep -q "market-analysis-scheduler"; then
        echo -e "${YELLOW}⚠️ 调度器已在运行中${NC}"
        pm2 show market-analysis-scheduler
        return
    fi
    
    # 启动调度器
    pm2 start ecosystem.config.js
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 调度器启动成功${NC}"
        echo ""
        echo -e "${BLUE}📊 调度器信息:${NC}"
        echo "  • 每天日本时间早上7:00执行"
        echo "  • 生成前一天的市场分析报告"
        echo "  • 包括：数字货币、A股、港股、美股、日股"
        echo ""
        pm2 show market-analysis-scheduler
    else
        echo -e "${RED}❌ 调度器启动失败${NC}"
        exit 1
    fi
}

# 停止调度器
stop_scheduler() {
    echo -e "${BLUE}🛑 正在停止市场分析调度器...${NC}"
    
    pm2 stop market-analysis-scheduler
    pm2 delete market-analysis-scheduler
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 调度器已停止${NC}"
    else
        echo -e "${RED}❌ 停止调度器失败${NC}"
        exit 1
    fi
}

# 重启调度器
restart_scheduler() {
    echo -e "${BLUE}🔄 正在重启市场分析调度器...${NC}"
    
    stop_scheduler
    sleep 2
    start_scheduler
}

# 查看状态
show_status() {
    echo -e "${BLUE}📊 市场分析调度器状态${NC}"
    echo ""
    
    if pm2 list | grep -q "market-analysis-scheduler"; then
        pm2 show market-analysis-scheduler
        echo ""
        echo -e "${GREEN}✅ 调度器正在运行${NC}"
        echo ""
        echo -e "${BLUE}📅 下次执行时间:${NC}"
        echo "  • 每天日本时间早上7:00"
        echo ""
        echo -e "${BLUE}📁 输出目录:${NC}"
        echo "  • ./output/daily-reports/"
    else
        echo -e "${RED}❌ 调度器未运行${NC}"
    fi
}

# 查看日志
show_logs() {
    echo -e "${BLUE}📋 查看调度器日志${NC}"
    echo ""
    
    if pm2 list | grep -q "market-analysis-scheduler"; then
        pm2 logs market-analysis-scheduler --lines 50
    else
        echo -e "${RED}❌ 调度器未运行${NC}"
        echo ""
        echo -e "${BLUE}查看历史日志文件:${NC}"
        if [ -f "./logs/market-scheduler.log" ]; then
            echo "最近的日志:"
            tail -n 20 ./logs/market-scheduler.log
        else
            echo "暂无日志文件"
        fi
    fi
}

# 手动执行分析
run_analysis() {
    echo -e "${BLUE}🔄 手动执行市场分析...${NC}"
    echo ""
    
    # 直接运行分析脚本
    node -e "
        import MarketAnalysisScheduler from './scheduler/market-analysis-scheduler.js';
        const scheduler = new MarketAnalysisScheduler();
        scheduler.runDailyAnalysis().then(() => {
            console.log('✅ 分析完成');
            process.exit(0);
        }).catch(error => {
            console.error('❌ 分析失败:', error);
            process.exit(1);
        });
    "
}

# 安装依赖
install_deps() {
    echo -e "${BLUE}📦 正在安装依赖...${NC}"
    
    npm install
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 依赖安装成功${NC}"
    else
        echo -e "${RED}❌ 依赖安装失败${NC}"
        exit 1
    fi
}

# 主逻辑
case "$1" in
    start)
        start_scheduler
        ;;
    stop)
        stop_scheduler
        ;;
    restart)
        restart_scheduler
        ;;
    status)
        show_status
        ;;
    logs)
        show_logs
        ;;
    run)
        run_analysis
        ;;
    install)
        install_deps
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        echo -e "${RED}❌ 未知命令: $1${NC}"
        echo ""
        show_help
        exit 1
        ;;
esac