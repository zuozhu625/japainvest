#!/bin/bash

# 新闻智能体启动脚本
# 确保加密货币和股票新闻智能体稳定运行

echo "🚀 启动新闻智能体..."

# 设置工作目录
cd /root/日本金融项目/backend

# 创建日志目录
mkdir -p logs

# 函数：启动智能体
start_agent() {
    local agent_name=$1
    local agent_file=$2
    local log_file=$3
    
    echo "📊 检查 $agent_name 状态..."
    
    # 检查是否已经在运行
    if pgrep -f "$agent_file" > /dev/null; then
        echo "✅ $agent_name 已在运行"
        return 0
    fi
    
    echo "🔄 启动 $agent_name..."
    nohup node "$agent_file" > "$log_file" 2>&1 &
    local pid=$!
    
    # 等待3秒检查是否启动成功
    sleep 3
    
    if kill -0 $pid 2>/dev/null; then
        echo "✅ $agent_name 启动成功，PID: $pid"
        return 0
    else
        echo "❌ $agent_name 启动失败"
        echo "📋 错误日志："
        tail -20 "$log_file"
        return 1
    fi
}

# 函数：检查智能体健康状态
check_agent_health() {
    local agent_name=$1
    local log_file=$2
    
    echo "🔍 检查 $agent_name 健康状态..."
    
    if [ -f "$log_file" ]; then
        # 检查最近5分钟内是否有活动
        if find "$log_file" -mmin -5 | grep -q .; then
            echo "✅ $agent_name 运行正常（最近有日志活动）"
        else
            echo "⚠️ $agent_name 可能已停止（最近无日志活动）"
            return 1
        fi
    else
        echo "❌ $agent_name 日志文件不存在"
        return 1
    fi
}

# 启动加密货币智能体
start_agent "加密货币智能体" "langchain/agents/crypto-news-agent.js" "logs/crypto-agent.log"

# 启动股票智能体
start_agent "股票智能体" "langchain/agents/stock-news-agent.js" "logs/stock-agent.log"

echo ""
echo "📊 最终状态检查："
echo "==============================================="
ps aux | grep -E "(crypto|stock|news)" | grep -v grep

echo ""
echo "🔍 健康状态检查："
echo "==============================================="
check_agent_health "加密货币智能体" "logs/crypto-agent.log"
check_agent_health "股票智能体" "logs/stock-agent.log"

echo ""
echo "📋 监控命令："
echo "==============================================="
echo "查看所有智能体日志: tail -f logs/*.log"
echo "查看加密货币日志: tail -f logs/crypto-agent.log"
echo "查看股票智能体日志: tail -f logs/stock-agent.log"
echo "查看进程状态: ps aux | grep -E '(crypto|stock|news)'"

echo ""
echo "✅ 新闻智能体启动完成！"
