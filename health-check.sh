#!/bin/bash

# 日本金融项目 - 健康检查脚本
# 用于快速检查所有服务的运行状态

echo "================================"
echo "日本金融项目 - 健康检查"
echo "时间: $(date '+%Y-%m-%d %H:%M:%S')"
echo "================================"
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查前端服务
echo -n "前端服务 (8084): "
if curl -s --max-time 5 http://localhost:8084 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

# 检查后端API
echo -n "后端API (8090): "
response=$(curl -s --max-time 5 http://localhost:8090/health 2>/dev/null)
if echo "$response" | grep -q "OK"; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

# 检查加密货币数据采集器
echo -n "加密货币数据采集器 (8093): "
if curl -s --max-time 5 http://localhost:8093/api/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${YELLOW}⚠️  可能未启动或无HTTP接口${NC}"
fi

# 检查新闻智能体
echo -n "数字货币新闻智能体 (8091): "
if curl -s --max-time 5 http://localhost:8091/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

echo -n "股票新闻智能体 (8092): "
if curl -s --max-time 5 http://localhost:8092/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

# 检查市场分析智能体
echo -n "数字货币市场分析 (8095): "
if curl -s --max-time 5 http://localhost:8095/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

echo -n "美股市场分析 (8096): "
if curl -s --max-time 5 http://localhost:8096/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

echo -n "日股市场分析 (8097): "
if curl -s --max-time 5 http://localhost:8097/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

echo -n "港股市场分析 (8098): "
if curl -s --max-time 5 http://localhost:8098/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

# 检查个股分析API
echo -n "数字货币个股API (8099): "
if curl -s --max-time 5 http://localhost:8099/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

echo -n "股票个股API (8100): "
if curl -s --max-time 5 http://localhost:8100/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 正常${NC}"
else
    echo -e "${RED}❌ 异常${NC}"
fi

echo ""
echo "================================"
echo "PM2进程状态:"
echo "================================"
pm2 list | grep -E "jp-financial|jp-crypto|jp-stock|jp-us|jp-jp|jp-hk" | grep "online" && echo -e "${GREEN}所有进程在线${NC}" || echo -e "${RED}部分进程异常${NC}"

echo ""
echo "================================"
echo "最近的分析报告:"
echo "================================"
echo -n "数字货币个股分析数量: "
curl -s "http://localhost:8090/api/v1/crypto-individual?limit=1" 2>/dev/null | grep -o '"success":true' > /dev/null && echo -e "${GREEN}API正常${NC}" || echo -e "${RED}API异常${NC}"

echo -n "股票个股分析数量: "
curl -s "http://localhost:8090/api/v1/stock-individual?limit=1" 2>/dev/null | grep -o '"success":true' > /dev/null && echo -e "${GREEN}API正常${NC}" || echo -e "${RED}API异常${NC}"

echo ""
echo "================================"
echo "检查完成: $(date '+%Y-%m-%d %H:%M:%S')"
echo "================================"

