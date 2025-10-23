#!/bin/bash

# LangChain 依赖安装脚本
# 用于一键安装所有必需的依赖包

set -e

echo "=========================================="
echo "🚀 开始安装 LangChain 项目依赖"
echo "=========================================="

# 检查 Node.js 版本
echo "📋 检查 Node.js 版本..."
node_version=$(node --version)
echo "当前 Node.js 版本: $node_version"

if [[ $node_version < "v18.0.0" ]]; then
    echo "❌ 错误: 需要 Node.js 18.0.0 或更高版本"
    exit 1
fi

# 进入项目目录
cd /root/日本金融项目/backend

echo ""
echo "📦 安装核心依赖..."

# 核心 LangChain 依赖
echo "  - 安装 LangChain 核心包..."
npm install --save @langchain/openai@^0.3.0
npm install --save langchain@^0.3.0
npm install --save @langchain/core@^0.3.0

# 新闻抓取和处理依赖
echo "  - 安装新闻处理包..."
npm install --save rss-parser@^1.15.0
npm install --save cheerio@^1.0.0-rc.12

# 定时任务依赖
echo "  - 安装定时任务包..."
npm install --save node-schedule@^2.1.1

# 环境配置依赖
echo "  - 安装环境配置包..."
npm install --save dotenv@^16.3.1

# 检查是否已存在 axios（避免重复安装）
if ! npm list axios > /dev/null 2>&1; then
    echo "  - 安装 HTTP 客户端..."
    npm install --save axios@^1.6.2
else
    echo "  - axios 已存在，跳过安装"
fi

echo ""
echo "📦 安装开发依赖..."

# 开发依赖
echo "  - 安装开发工具..."
npm install --save-dev eslint@^8.54.0
npm install --save-dev prettier@^3.1.0
npm install --save-dev nodemon@^3.0.1

# 测试依赖
echo "  - 安装测试框架..."
npm install --save-dev jest@^29.7.0
npm install --save-dev supertest@^6.3.3
npm install --save-dev @types/jest@^29.5.8

echo ""
echo "🔧 配置环境变量..."

# 检查 .env 文件是否存在
if [ ! -f .env ]; then
    echo "  - 创建 .env 文件..."
    cp langchain/config.example.env .env
    echo "  - 请编辑 .env 文件，添加您的 API 密钥"
else
    echo "  - .env 文件已存在"
fi

echo ""
echo "📋 验证安装..."

# 验证关键包是否安装成功
echo "  - 验证 LangChain 包..."
if npm list @langchain/openai > /dev/null 2>&1; then
    echo "    ✅ @langchain/openai 安装成功"
else
    echo "    ❌ @langchain/openai 安装失败"
    exit 1
fi

if npm list langchain > /dev/null 2>&1; then
    echo "    ✅ langchain 安装成功"
else
    echo "    ❌ langchain 安装失败"
    exit 1
fi

if npm list rss-parser > /dev/null 2>&1; then
    echo "    ✅ rss-parser 安装成功"
else
    echo "    ❌ rss-parser 安装失败"
    exit 1
fi

if npm list cheerio > /dev/null 2>&1; then
    echo "    ✅ cheerio 安装成功"
else
    echo "    ❌ cheerio 安装失败"
    exit 1
fi

if npm list node-schedule > /dev/null 2>&1; then
    echo "    ✅ node-schedule 安装成功"
else
    echo "    ❌ node-schedule 安装失败"
    exit 1
fi

echo ""
echo "📊 生成依赖报告..."

# 生成依赖报告
echo "  - 核心依赖版本:"
npm list @langchain/openai langchain @langchain/core rss-parser cheerio node-schedule axios dotenv --depth=0

echo ""
echo "  - 开发依赖版本:"
npm list eslint prettier nodemon jest supertest @types/jest --depth=0

echo ""
echo "✅ 依赖安装完成！"
echo ""
echo "📝 下一步操作:"
echo "1. 编辑 .env 文件，添加您的 API 密钥"
echo "2. 运行 'npm run db:generate' 生成 Prisma 客户端"
echo "3. 运行 'npm start' 启动服务"
echo "4. 访问 http://localhost:8090/api/v1/news-agent/status 查看状态"
echo ""
echo "📚 更多信息请查看:"
echo "- 开发指南: langchain/DEVELOPMENT_GUIDE.md"
echo "- 快速开始: langchain/GET_STARTED.md"
echo "- 集成指南: langchain/INTEGRATION.md"
echo ""
echo "=========================================="
