#!/bin/bash

echo "📊 数字货币数据服务监控报告"
echo "时间: $(date)"
echo "================================"

# 检查服务状态
echo "🔍 服务状态:"
ps aux | grep -E "(crypto|enhanced)" | grep -v grep

# 检查端口
echo -e "\n🌐 端口状态:"
netstat -tlnp | grep -E "(8090|8092)"

# 检查Redis
echo -e "\n💾 Redis状态:"
redis-cli info memory | grep used_memory_human

# 检查数据库连接
echo -e "\n🗄️ 数据库状态:"
psql -h localhost -p 5433 -U postgres -d financial_db -c "SELECT COUNT(*) as asset_count FROM fact_crypto_asset_intraday WHERE as_of > NOW() - INTERVAL '1 hour';" 2>/dev/null || echo "数据库连接失败"

# 检查最新数据
echo -e "\n📈 最新数据:"
curl -s http://localhost:8092/api/health 2>/dev/null | head -5 || echo "独立服务未运行"

echo -e "\n================================"
echo "监控完成"
