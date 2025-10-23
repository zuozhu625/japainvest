#!/bin/bash
# sitemap-verify.sh - 日本金融项目Sitemap部署后验证脚本
# 基于bongda.site防坑规范

echo "=========================================="
echo "日本金融项目 - Sitemap部署验证"
echo "=========================================="

# 配置
SITE_URL="https://japainvest.site"
DB_HOST="localhost"
DB_PORT="5433"
DB_USER="financial_user"
DB_NAME="financial_db"

# 1. 检查sitemap总URL数
echo ""
echo "1. 检查URL总数:"
URL_COUNT=$(curl -s ${SITE_URL}/sitemap.xml | grep -c "<loc>" || echo "0")
echo "   总URL数: $URL_COUNT"

if [ $URL_COUNT -lt 100 ]; then
  echo "   ⚠️ 警告: URL数量过少（<100）"
elif [ $URL_COUNT -gt 5000 ]; then
  echo "   ⚠️ 警告: URL数量过多（>5000）"
else
  echo "   ✅ URL数量正常"
fi

# 2. 检查sitemap生成时间和防护标识
echo ""
echo "2. 检查生成时间和防护机制:"
HEADERS=$(curl -s -I ${SITE_URL}/sitemap.xml)
echo "$HEADERS" | grep "X-Sitemap-Generated" && echo "   ✅ 生成时间正常" || echo "   ⚠️ 未找到生成时间头"
echo "$HEADERS" | grep "X-Sitemap-Protection: four-layer-enabled" && echo "   ✅ 四重防护已启用" || echo "   ❌ 四重防护未启用"
echo "$HEADERS" | grep "X-Sitemap-Cached: false" && echo "   ✅ 缓存已禁用" || echo "   ⚠️ 缓存状态异常"

# 3. 检查缓存时间
CACHE_CONTROL=$(echo "$HEADERS" | grep -i "cache-control" | grep -o "max-age=[0-9]*" | cut -d= -f2)
if [ "$CACHE_CONTROL" = "600" ]; then
  echo "   ✅ CDN缓存时间正确（10分钟）"
elif [ "$CACHE_CONTROL" = "3600" ]; then
  echo "   ❌ CDN缓存时间过长（1小时）- 需要修复"
else
  echo "   ⚠️ CDN缓存时间: ${CACHE_CONTROL}秒"
fi

# 4. 抽样检查内容状态（如果数据库可访问）
echo ""
echo "3. 抽样检查内容状态（前20条）:"

# 检查加密货币新闻
echo "   检查加密货币新闻..."
CRYPTO_NEWS_IDS=$(curl -s ${SITE_URL}/sitemap.xml | grep -oP 'crypto-news/\K[^<]+' | head -10)
ARCHIVED_COUNT=0

if [ -n "$CRYPTO_NEWS_IDS" ]; then
  for id in $CRYPTO_NEWS_IDS; do
    # 这里需要根据实际数据库结构调整查询
    # STATUS=$(PGPASSWORD=financial_password psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -tAc "SELECT status FROM articles WHERE id='$id'" 2>/dev/null)
    # if [ "$STATUS" != "published" ]; then
    #   echo "   ❌ 加密货币新闻ID $id 状态异常: $STATUS"
    #   ARCHIVED_COUNT=$((ARCHIVED_COUNT+1))
    # fi
    echo "   📝 检查ID: $id (需要数据库访问权限)"
  done
else
  echo "   ⚠️ 未找到加密货币新闻URL"
fi

# 检查股票新闻
echo "   检查股票新闻..."
STOCK_NEWS_IDS=$(curl -s ${SITE_URL}/sitemap.xml | grep -oP 'stocks-news/\K[^<]+' | head -10)

if [ -n "$STOCK_NEWS_IDS" ]; then
  for id in $STOCK_NEWS_IDS; do
    echo "   📝 检查ID: $id (需要数据库访问权限)"
  done
else
  echo "   ⚠️ 未找到股票新闻URL"
fi

# 5. 检查服务日志（如果可访问）
echo ""
echo "4. 检查最近的Sitemap生成日志:"
if command -v journalctl &> /dev/null; then
  echo "   查看系统日志..."
  journalctl -u astro-ssr.service --since "5 minutes ago" | grep "\[Sitemap\]" | tail -10 || echo "   ⚠️ 未找到相关日志"
elif [ -f "/root/日本金融项目/frontend.log" ]; then
  echo "   查看应用日志..."
  tail -20 /root/日本金融项目/frontend.log | grep "\[Sitemap\]" || echo "   ⚠️ 未找到Sitemap日志"
else
  echo "   ⚠️ 无法访问日志文件"
fi

# 6. 检查各类内容数量分布
echo ""
echo "5. 检查内容类型分布:"
CRYPTO_NEWS_COUNT=$(curl -s ${SITE_URL}/sitemap.xml | grep -c "crypto-news/" || echo "0")
STOCK_NEWS_COUNT=$(curl -s ${SITE_URL}/sitemap.xml | grep -c "stocks-news/" || echo "0")
CRYPTO_INDIVIDUAL_COUNT=$(curl -s ${SITE_URL}/sitemap.xml | grep -c "crypto-individual/" || echo "0")
STOCK_INDIVIDUAL_COUNT=$(curl -s ${SITE_URL}/sitemap.xml | grep -c "stock-individual/" || echo "0")
CRYPTO_INSIGHT_COUNT=$(curl -s ${SITE_URL}/sitemap.xml | grep -c "crypto-expert-insight/" || echo "0")
STOCK_INSIGHT_COUNT=$(curl -s ${SITE_URL}/sitemap.xml | grep -c "stock-expert-insight/" || echo "0")

echo "   📰 加密货币新闻: $CRYPTO_NEWS_COUNT 条"
echo "   📈 股票新闻: $STOCK_NEWS_COUNT 条"
echo "   🔍 加密货币个股分析: $CRYPTO_INDIVIDUAL_COUNT 条"
echo "   📊 股票个股分析: $STOCK_INDIVIDUAL_COUNT 条"
echo "   💡 加密货币专家见解: $CRYPTO_INSIGHT_COUNT 条"
echo "   🎯 股票专家见解: $STOCK_INSIGHT_COUNT 条"

TOTAL_DYNAMIC=$((CRYPTO_NEWS_COUNT + STOCK_NEWS_COUNT + CRYPTO_INDIVIDUAL_COUNT + STOCK_INDIVIDUAL_COUNT + CRYPTO_INSIGHT_COUNT + STOCK_INSIGHT_COUNT))
echo "   📋 动态内容总计: $TOTAL_DYNAMIC 条"

# 7. 检查XML格式
echo ""
echo "6. 检查XML格式:"
if curl -s ${SITE_URL}/sitemap.xml | xmllint --noout - 2>/dev/null; then
  echo "   ✅ XML格式正确"
else
  echo "   ❌ XML格式错误"
fi

# 8. 性能检查
echo ""
echo "7. 性能检查:"
RESPONSE_TIME=$(curl -o /dev/null -s -w "%{time_total}" ${SITE_URL}/sitemap.xml)
echo "   ⏱️ 响应时间: ${RESPONSE_TIME}秒"

if (( $(echo "$RESPONSE_TIME < 5.0" | bc -l) )); then
  echo "   ✅ 响应时间正常"
else
  echo "   ⚠️ 响应时间较慢"
fi

echo ""
echo "=========================================="
echo "验证完成"
echo "=========================================="

# 总结
echo ""
echo "📊 验证总结:"
echo "   - URL总数: $URL_COUNT"
echo "   - 动态内容: $TOTAL_DYNAMIC 条"
echo "   - 响应时间: ${RESPONSE_TIME}秒"
echo ""

if [ $URL_COUNT -gt 100 ] && [ $TOTAL_DYNAMIC -gt 0 ]; then
  echo "✅ 基础验证通过"
else
  echo "❌ 验证发现问题，请检查配置"
fi

echo ""
echo "📝 下一步建议:"
echo "   1. 在Google Search Console提交sitemap"
echo "   2. 监控404错误率（目标 <5%）"
echo "   3. 定期运行此验证脚本"
echo "   4. 检查日志中的过滤统计信息"
