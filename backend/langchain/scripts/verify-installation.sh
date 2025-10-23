#!/bin/bash

# LangChain 安装验证脚本
# 验证所有依赖和配置是否正确安装

set -e

echo "=========================================="
echo "🔍 LangChain 安装验证"
echo "=========================================="

# 进入项目目录
cd /root/日本金融项目/backend

echo "📋 检查环境..."

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未安装 Node.js"
    exit 1
fi

node_version=$(node --version)
echo "✅ Node.js 版本: $node_version"

# 检查 npm
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未安装 npm"
    exit 1
fi

npm_version=$(npm --version)
echo "✅ npm 版本: $npm_version"

echo ""
echo "📦 检查依赖包..."

# 检查核心依赖
dependencies=(
    "@langchain/openai"
    "langchain"
    "@langchain/core"
    "rss-parser"
    "cheerio"
    "node-schedule"
    "axios"
    "dotenv"
)

for dep in "${dependencies[@]}"; do
    if npm list "$dep" > /dev/null 2>&1; then
        version=$(npm list "$dep" --depth=0 | grep "$dep" | awk '{print $2}' | sed 's/@//')
        echo "✅ $dep: $version"
    else
        echo "❌ $dep: 未安装"
        exit 1
    fi
done

echo ""
echo "🔧 检查配置文件..."

# 检查 .env 文件
if [ -f .env ]; then
    echo "✅ .env 文件存在"
    
    # 检查关键环境变量
    if grep -q "OPENAI_API_KEY" .env; then
        echo "✅ OPENAI_API_KEY 已配置"
    else
        echo "⚠️  警告: OPENAI_API_KEY 未配置"
    fi
    
    if grep -q "OPENAI_MODEL" .env; then
        echo "✅ OPENAI_MODEL 已配置"
    else
        echo "⚠️  警告: OPENAI_MODEL 未配置"
    fi
else
    echo "❌ .env 文件不存在"
    exit 1
fi

# 检查 Prisma 配置
if [ -f prisma/schema.prisma ]; then
    echo "✅ Prisma 配置文件存在"
else
    echo "⚠️  警告: Prisma 配置文件不存在"
fi

echo ""
echo "🧪 测试模块加载..."

# 创建测试脚本
cat > test-modules.js << 'EOF'
const fs = require('fs');
const path = require('path');

console.log('🔍 测试模块加载...');

// 测试 LangChain 配置
try {
  const { LangChainConfig } = require('./langchain/config/langchain.config');
  console.log('✅ LangChainConfig 加载成功');
} catch (error) {
  console.error('❌ LangChainConfig 加载失败:', error.message);
  process.exit(1);
}

// 测试模型配置
try {
  const { getModelConfig } = require('./langchain/config/models.config');
  console.log('✅ ModelsConfig 加载成功');
} catch (error) {
  console.error('❌ ModelsConfig 加载失败:', error.message);
  process.exit(1);
}

// 测试分析服务
try {
  const { AnalysisService } = require('./langchain/services/analysis.service');
  console.log('✅ AnalysisService 加载成功');
} catch (error) {
  console.error('❌ AnalysisService 加载失败:', error.message);
  process.exit(1);
}

// 测试新闻调度服务
try {
  const { NewsSchedulerService } = require('./langchain/services/news-scheduler.service');
  console.log('✅ NewsSchedulerService 加载成功');
} catch (error) {
  console.error('❌ NewsSchedulerService 加载失败:', error.message);
  process.exit(1);
}

// 测试新闻智能体
try {
  const { CryptoNewsAgent } = require('./langchain/agents/crypto-news-agent');
  console.log('✅ CryptoNewsAgent 加载成功');
} catch (error) {
  console.error('❌ CryptoNewsAgent 加载失败:', error.message);
  process.exit(1);
}

// 测试路由
try {
  const newsAgentRoutes = require('./langchain/routes/news-agent.routes');
  console.log('✅ NewsAgentRoutes 加载成功');
} catch (error) {
  console.error('❌ NewsAgentRoutes 加载失败:', error.message);
  process.exit(1);
}

console.log('✅ 所有模块加载成功');
EOF

# 运行模块测试
node test-modules.js

# 清理测试文件
rm -f test-modules.js

echo ""
echo "🗄️ 检查数据库连接..."

# 检查 Prisma 客户端
if [ -f "node_modules/.prisma/client/index.js" ]; then
    echo "✅ Prisma 客户端已生成"
else
    echo "⚠️  警告: Prisma 客户端未生成，运行 'npx prisma generate'"
fi

echo ""
echo "🌐 检查网络连接..."

# 检查关键网站连接
sites=(
    "https://www.coindesk.com"
    "https://cointelegraph.com"
    "https://decrypt.co"
)

for site in "${sites[@]}"; do
    if curl -s --head "$site" | head -n 1 | grep -q "200 OK"; then
        echo "✅ $site: 连接正常"
    else
        echo "⚠️  警告: $site: 连接异常"
    fi
done

echo ""
echo "📊 检查端口状态..."

# 检查端口 8090
if lsof -Pi :8090 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "✅ 端口 8090: 已被占用 (服务可能正在运行)"
else
    echo "ℹ️  端口 8090: 空闲 (可以启动服务)"
fi

echo ""
echo "📁 检查文件结构..."

# 检查关键文件
files=(
    "langchain/config/langchain.config.js"
    "langchain/config/models.config.js"
    "langchain/services/analysis.service.js"
    "langchain/services/news-scheduler.service.js"
    "langchain/agents/crypto-news-agent.js"
    "langchain/routes/news-agent.routes.js"
    "langchain/scripts/install-dependencies.sh"
    "langchain/scripts/quick-setup.sh"
    "langchain/scripts/start-scheduler.js"
)

for file in "${files[@]}"; do
    if [ -f "$file" ]; then
        echo "✅ $file: 存在"
    else
        echo "❌ $file: 不存在"
        exit 1
    fi
done

echo ""
echo "✅ 安装验证完成！"
echo ""
echo "📝 下一步操作:"
echo "1. 确保 .env 文件中的 API 密钥已正确配置"
echo "2. 运行 'npx prisma generate' 生成 Prisma 客户端"
echo "3. 运行 'npm start' 启动服务"
echo "4. 访问 http://localhost:8090/api/v1/news-agent/status 查看状态"
echo ""
echo "📚 相关文档:"
echo "- 开发指南: langchain/DEVELOPMENT_GUIDE.md"
echo "- 依赖清单: langchain/DEPENDENCIES.md"
echo "- 架构说明: langchain/ARCHITECTURE.md"
echo ""
echo "=========================================="
