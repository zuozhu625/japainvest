#!/bin/bash

# 新闻智能体监控脚本
# 用于检查和管理加密货币和股票新闻智能体

echo "📊 新闻智能体监控面板"
echo "==============================================="

# 设置工作目录
cd /root/日本金融项目/backend

# 检查进程状态
echo "🔍 进程状态检查："
echo "-----------------------------------------------"
ps aux | grep -E "(crypto|stock|news)" | grep -v grep | while read line; do
    echo "✅ $line"
done

echo ""
echo "📋 日志状态检查："
echo "-----------------------------------------------"

# 检查加密货币智能体日志
if [ -f "logs/app.log" ]; then
    echo "✅ 加密货币智能体日志: logs/app.log ($(wc -l < logs/app.log) 行)"
    echo "   最新活动: $(stat -c %y logs/app.log)"
else
    echo "❌ 加密货币智能体日志不存在"
fi

# 检查股票智能体日志
if [ -f "logs/stock-agent.log" ]; then
    echo "✅ 股票智能体日志: logs/stock-agent.log ($(wc -l < logs/stock-agent.log) 行)"
    echo "   最新活动: $(stat -c %y logs/stock-agent.log)"
else
    echo "❌ 股票智能体日志不存在"
fi

echo ""
echo "📈 最近处理统计："
echo "-----------------------------------------------"

# 显示最近的加密货币处理结果
echo "🔍 加密货币智能体最近处理："
tail -10 logs/app.log | grep -E "(处理成功|跳过处理|拒绝保存|统计:)" | tail -3

echo ""
echo "📊 股票智能体最近处理："
tail -10 logs/stock-agent.log | grep -E "(处理成功|跳过处理|拒绝保存|统计:)" | tail -3

echo ""
echo "🎯 监控命令："
echo "==============================================="
echo "实时监控所有日志: tail -f logs/*.log"
echo "监控加密货币: tail -f logs/app.log | grep -E '(相关性验证|AI生成|跳过处理)'"
echo "监控股票智能体: tail -f logs/stock-agent.log | grep -E '(相关性验证|AI生成|跳过处理)'"
echo "查看进程: ps aux | grep -E '(crypto|stock|news)'"
echo "重启智能体: ./start-news-agents.sh"

echo ""
echo "✅ 监控完成！"
