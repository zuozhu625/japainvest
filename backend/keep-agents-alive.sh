#!/bin/bash

# 新闻智能体保活脚本
# 确保智能体在意外退出时自动重启

echo "🔄 启动智能体保活监控..."

# 设置工作目录
cd /root/日本金融项目/backend

# 函数：检查并重启智能体
check_and_restart_agent() {
    local agent_name=$1
    local agent_file=$2
    local log_file=$3
    
    # 检查进程是否存在
    if ! pgrep -f "$agent_file" > /dev/null; then
        echo "⚠️ $agent_name 已停止，正在重启..."
        
        if [ "$agent_name" = "股票智能体" ]; then
            # 股票智能体使用特殊启动方式
            nohup node -e "
const { StockNewsAgent } = require('./langchain/agents/stock-news-agent.js');
const agent = new StockNewsAgent();
console.log('🚀 股票智能体已重启');
agent.run().catch(console.error);
setInterval(() => {
  console.log('⏰ 定时执行股票新闻处理...');
  agent.run().catch(console.error);
}, 60 * 60 * 1000);
process.on('SIGINT', () => {
  console.log('📴 股票智能体正在关闭...');
  process.exit(0);
});
" > "$log_file" 2>&1 &
        else
            # 加密货币智能体直接启动
            nohup node "$agent_file" > "$log_file" 2>&1 &
        fi
        
        sleep 3
        
        if pgrep -f "$agent_file" > /dev/null; then
            echo "✅ $agent_name 重启成功"
        else
            echo "❌ $agent_name 重启失败"
        fi
    else
        echo "✅ $agent_name 运行正常"
    fi
}

# 主循环
while true; do
    echo ""
    echo "🔍 检查智能体状态 - $(date)"
    echo "==============================================="
    
    # 检查加密货币智能体
    check_and_restart_agent "加密货币智能体" "langchain/agents/crypto-news-agent.js" "logs/crypto-agent.log"
    
    # 检查股票智能体
    check_and_restart_agent "股票智能体" "langchain/agents/stock-news-agent.js" "logs/stock-agent.log"
    
    echo "⏳ 等待60秒后再次检查..."
    sleep 60
done
