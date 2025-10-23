#!/bin/bash

echo "🚀 启动后端开发服务器..."
echo ""

# 检查.env文件
if [ ! -f .env ]; then
    echo "⚠️  未找到.env文件，从.env.example复制..."
    cp .env.example .env
    echo "✅ .env文件已创建，请修改其中的配置"
    echo ""
fi

# 检查node_modules
if [ ! -d "node_modules" ]; then
    echo "📦 安装依赖..."
    npm install
    echo ""
fi

# 生成Prisma Client
echo "🔧 生成Prisma Client..."
npx prisma generate
echo ""

# 检查数据库连接
echo "🔍 检查数据库连接..."
if npx prisma db execute --stdin <<< "SELECT 1;" 2>/dev/null; then
    echo "✅ 数据库连接成功"
else
    echo "❌ 数据库连接失败"
    echo "请确保PostgreSQL正在运行并且.env中的DATABASE_URL配置正确"
    exit 1
fi
echo ""

# 运行数据库迁移
echo "🗄️  运行数据库迁移..."
npx prisma migrate deploy 2>/dev/null || npx prisma migrate dev --name init
echo ""

# 运行seed（如果需要）
read -p "是否运行数据库seed（生成测试数据）？(y/N) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🌱 运行数据库seed..."
    npm run db:seed
    echo ""
fi

# 创建logs目录
mkdir -p logs

echo "✅ 准备完成！"
echo ""
echo "📡 后端服务将在 http://localhost:8090 启动"
echo "📚 API文档: http://localhost:8090/api/v1"
echo "💚 健康检查: http://localhost:8090/health"
echo ""
echo "按 Ctrl+C 停止服务"
echo ""
echo "=" | head -c 60 | tr '\n' '='
echo ""

# 启动开发服务器
npm run dev

