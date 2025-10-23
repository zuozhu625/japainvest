#!/bin/bash

# LangChain 快速安装和测试脚本
# 一键完成依赖安装、配置和测试

set -e

echo "=========================================="
echo "🚀 LangChain 快速安装和测试"
echo "=========================================="

# 检查环境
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

# 进入项目目录
cd /root/日本金融项目/backend

echo ""
echo "📦 安装依赖..."

# 运行依赖安装脚本
if [ -f "langchain/scripts/install-dependencies.sh" ]; then
    chmod +x langchain/scripts/install-dependencies.sh
    ./langchain/scripts/install-dependencies.sh
else
    echo "❌ 错误: 找不到依赖安装脚本"
    exit 1
fi

echo ""
echo "🔧 配置环境变量..."

# 检查 .env 文件
if [ ! -f .env ]; then
    echo "  - 创建 .env 文件..."
    cp langchain/config.example.env .env
    echo "  - 请编辑 .env 文件，添加您的 API 密钥"
    echo "  - 特别是 OPENAI_API_KEY 和 OPENAI_MODEL"
else
    echo "  - .env 文件已存在"
fi

echo ""
echo "🗄️ 配置数据库..."

# 检查 Prisma 配置
if [ -f "prisma/schema.prisma" ]; then
    echo "  - 生成 Prisma 客户端..."
    npx prisma generate
    
    echo "  - 运行数据库迁移..."
    npx prisma migrate dev --name init_langchain || echo "  - 迁移可能已存在，跳过"
else
    echo "  - 警告: 未找到 Prisma 配置，请先配置数据库"
fi

echo ""
echo "🧪 运行测试..."

# 检查测试文件
if [ -f "langchain/tests" ]; then
    echo "  - 运行 LangChain 测试..."
    npm test -- langchain || echo "  - 测试可能失败，请检查配置"
else
    echo "  - 未找到测试文件，跳过测试"
fi

echo ""
echo "🔍 验证安装..."

# 验证关键模块
echo "  - 验证 LangChain 模块..."

# 创建测试脚本
cat > test-langchain.js << 'EOF'
const { LangChainConfig } = require('./langchain/config/langchain.config');
const { AnalysisService } = require('./langchain/services/analysis.service');
const { CryptoNewsAgent } = require('./langchain/agents/crypto-news-agent');

try {
  console.log('✅ LangChainConfig 加载成功');
  
  const config = new LangChainConfig();
  console.log('✅ LangChainConfig 初始化成功');
  
  const analysisService = new AnalysisService();
  console.log('✅ AnalysisService 初始化成功');
  
  const cryptoAgent = new CryptoNewsAgent();
  console.log('✅ CryptoNewsAgent 初始化成功');
  
  console.log('✅ 所有模块验证通过');
} catch (error) {
  console.error('❌ 模块验证失败:', error.message);
  process.exit(1);
}
EOF

# 运行验证
node test-langchain.js

# 清理测试文件
rm -f test-langchain.js

echo ""
echo "📊 检查服务状态..."

# 检查端口是否被占用
if lsof -Pi :8090 -sTCP:LISTEN -t >/dev/null ; then
    echo "  - 端口 8090 已被占用，服务可能已在运行"
    echo "  - 访问 http://localhost:8090/api/v1/news-agent/status 查看状态"
else
    echo "  - 端口 8090 空闲，可以启动服务"
fi

echo ""
echo "✅ 快速安装完成！"
echo ""
echo "📝 下一步操作:"
echo "1. 编辑 .env 文件，添加您的 API 密钥:"
echo "   OPENAI_API_KEY=sk-your-api-key-here"
echo "   OPENAI_MODEL=deepseek-chat"
echo ""
echo "2. 启动服务:"
echo "   npm start"
echo ""
echo "3. 测试 API:"
echo "   curl http://localhost:8090/api/v1/news-agent/status"
echo ""
echo "4. 手动触发任务:"
echo "   curl -X POST http://localhost:8090/api/v1/news-agent/trigger"
echo ""
echo "📚 更多信息:"
echo "- 开发指南: langchain/DEVELOPMENT_GUIDE.md"
echo "- 依赖清单: langchain/DEPENDENCIES.md"
echo "- 架构说明: langchain/ARCHITECTURE.md"
echo ""
echo "=========================================="
