# Financial Insight JP - Backend API

日本金融项目后端API服务

## 🚀 快速开始

### 前置要求

- Node.js 18+
- PostgreSQL 15+
- npm 8+

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 到 `.env` 并修改配置：

```bash
cp .env.example .env
```

重要配置项：
- `DATABASE_URL`: PostgreSQL数据库连接字符串
- `PORT`: 服务器端口（默认3002）
- `N8N_WEBHOOK_SECRET`: n8n webhook密钥
- `JWT_SECRET`: JWT签名密钥

### 3. 初始化数据库

```bash
# 生成Prisma Client
npm run db:generate

# 运行数据库迁移
npm run db:migrate

# 填充测试数据
npm run db:seed
```

### 4. 启动服务

开发模式：
```bash
npm run dev
# 或者使用快速启动脚本
./start-dev.sh
```

生产模式：
```bash
npm run build
npm start
```

### 5. 验证服务

访问健康检查端点：
```bash
curl http://localhost:3002/health
```

运行API测试：
```bash
node test-api.js
```

## 📡 API端点

### 基础URL
- 开发环境: `http://localhost:3002/api/v1`
- 生产环境: `https://api.yourdomain.com/api/v1`

### 主要端点

#### 文章 (Articles)
- `GET /articles` - 获取文章列表
- `GET /articles/:id` - 获取单篇文章
- `GET /articles/popular` - 获取热门文章
- `GET /articles/featured` - 获取特色文章
- `GET /articles/search?q=keyword` - 搜索文章
- `POST /articles/:id/view` - 增加浏览量
- `POST /articles` - 创建文章（需要认证）
- `PUT /articles/:id` - 更新文章（需要认证）
- `DELETE /articles/:id` - 删除文章（需要认证）

#### 分析 (Analysis)
- `GET /analysis` - 获取分析列表
- `GET /analysis/:id` - 获取单个分析
- `GET /analysis/symbol/:symbol` - 根据符号获取分析
- `GET /analysis/popular` - 获取热门分析
- `GET /analysis/latest` - 获取最新分析
- `POST /analysis/:id/view` - 增加浏览量
- `POST /analysis` - 创建分析（需要认证）
- `PUT /analysis/:id` - 更新分析（需要认证）
- `DELETE /analysis/:id` - 删除分析（需要认证）

#### 作者 (Authors)
- `GET /authors` - 获取作者列表
- `GET /authors/:id` - 获取作者详情

#### 标签 (Tags)
- `GET /tags` - 获取标签列表

#### Webhook
- `POST /webhook/n8n/article` - 接收n8n文章推送
- `POST /webhook/market-data` - 接收市场数据
- `POST /webhook/ai-analysis` - 接收AI分析结果

## 🗄️ 数据库管理

### Prisma命令

```bash
# 生成Prisma Client
npm run db:generate

# 创建新的迁移
npm run db:migrate

# 部署迁移（生产环境）
npm run db:migrate:deploy

# 打开Prisma Studio（数据库GUI）
npm run db:studio

# 重置数据库（开发环境）
npm run db:reset

# 完整设置（generate + migrate + seed）
npm run db:setup
```

### 数据库Schema

主要数据表：
- `articles` - 文章表
- `authors` - 作者表
- `tags` - 标签表
- `analysis` - 分析报告表
- `market_data` - 市场数据表
- `webhook_logs` - Webhook日志表

详见 `prisma/schema.prisma`

## 🔧 开发

### 项目结构

```
backend/
├── src/
│   ├── app.js                 # Express应用入口
│   ├── config/
│   │   ├── index.js          # 配置管理
│   │   └── database.js       # 数据库连接
│   ├── controllers/          # 控制器
│   ├── models/               # 数据模型
│   ├── routes/               # 路由
│   ├── middleware/           # 中间件
│   ├── services/             # 服务层
│   └── utils/                # 工具函数
├── prisma/
│   └── schema.prisma         # 数据库Schema
├── scripts/
│   └── seed.js               # 数据库seed脚本
├── logs/                     # 日志文件
├── test-api.js               # API测试脚本
├── start-dev.sh              # 快速启动脚本
└── package.json
```

### 代码规范

```bash
# 运行ESLint
npm run lint

# 格式化代码
npm run format
```

### 测试

```bash
# 运行所有测试
npm test

# 监听模式
npm run test:watch
```

## 🚢 部署

### Docker部署

```bash
# 构建镜像
docker-compose build backend

# 启动服务
docker-compose up -d backend

# 查看日志
docker-compose logs -f backend
```

### 生产环境配置

1. 设置环境变量 `NODE_ENV=production`
2. 使用强密钥配置 `JWT_SECRET` 和 `N8N_WEBHOOK_SECRET`
3. 配置数据库连接池
4. 启用HTTPS
5. 配置Nginx反向代理
6. 设置日志轮转
7. 配置监控和告警

## 📊 监控

### 健康检查

```bash
curl http://localhost:3002/health
```

返回：
```json
{
  "status": "OK",
  "timestamp": "2025-10-15T10:00:00.000Z",
  "service": "Financial Insight JP Backend",
  "version": "1.0.0",
  "environment": "development"
}
```

### 日志

日志文件位置：`logs/app.log`

查看实时日志：
```bash
tail -f logs/app.log
```

## 🔐 安全

- 使用Helmet.js保护HTTP头
- CORS配置
- 速率限制
- 输入验证
- SQL注入防护（Prisma ORM）
- XSS防护

## 📝 环境变量

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `NODE_ENV` | development | 运行环境 |
| `PORT` | 3002 | 服务器端口 |
| `DATABASE_URL` | - | PostgreSQL连接字符串 |
| `JWT_SECRET` | - | JWT签名密钥 |
| `N8N_WEBHOOK_SECRET` | - | n8n webhook密钥 |
| `CORS_ORIGIN` | http://localhost:4321 | CORS允许的源 |
| `LOG_LEVEL` | info | 日志级别 |

## 🤝 贡献

欢迎提交Issue和Pull Request！

## 📄 许可证

MIT License

