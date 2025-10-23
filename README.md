# Financial Insight JP - 日本金融项目

<div align="center">

**AI驱动的日本金融资讯平台**

[![Node.js](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.11+-blue)](https://www.python.org/)
[![Astro](https://img.shields.io/badge/Astro-4+-orange)](https://astro.build/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue)](https://www.postgresql.org/)
[![Status](https://img.shields.io/badge/Status-Development-yellow)](https://github.com)

[文档中心](./docs/) • [快速开始](#-快速开始) • [端口配置](./docs/端口配置说明.md) • [API文档](./docs/DEPLOYMENT.md)

</div>

---

## 📋 项目简介

**Financial Insight JP** 是一个基于AI技术的日本金融资讯平台，专注于提供：

- 📰 **金融新闻聚合** - 自动采集和整理日本金融市场新闻
- 🤖 **AI智能分析** - 使用GPT-4和LangChain进行深度市场分析
- 📊 **数据可视化** - 加密货币和股票市场数据展示
- 🔔 **实时推送** - 通过n8n工作流实现自动化内容生成

---

## 🏗️ 技术架构

```
┌─────────────────────────────────────────────────────────┐
│                    日本金融项目架构                       │
├─────────────────────────────────────────────────────────┤
│  前端层 (Frontend - Astro SSR)                           │
│  ├─ 服务端渲染 (SSR)                     端口: 8084     │
│  ├─ 静态资源服务                                         │
│  └─ API集成                                             │
├─────────────────────────────────────────────────────────┤
│  后端API层 (Backend - Node.js + Express)                │
│  ├─ RESTful API服务                     端口: 8090     │
│  ├─ Prisma ORM                                          │
│  ├─ JWT认证                                             │
│  └─ Webhook接收                                         │
├─────────────────────────────────────────────────────────┤
│  AI分析层 (AI Analysis - Python + FastAPI)              │
│  ├─ LangChain智能体                     端口: 8000     │
│  ├─ GPT-4集成                                           │
│  ├─ 市场数据分析                                         │
│  └─ 自然语言处理                                         │
├─────────────────────────────────────────────────────────┤
│  数据层 (Data Layer)                                     │
│  ├─ PostgreSQL数据库                    端口: 5433     │
│  ├─ Redis缓存                           端口: 6379     │
│  └─ n8n工作流引擎                       端口: 5678     │
└─────────────────────────────────────────────────────────┘
```

---

## 🔌 端口配置

**重要**: 本项目部署在 `bongda.site` 服务器，所有端口已避免与现有项目冲突。

| 服务 | 端口 | 状态 | 说明 |
|------|------|------|------|
| **前端SSR** | 8084 | ✅ | Astro服务端渲染 |
| **后端API** | 8090 | ✅ | Node.js + Express + Prisma |
| **AI分析** | 8000 | ✅ | Python FastAPI + LangChain |
| **PostgreSQL** | 5433 | ✅ | 独立数据库实例 |
| **Redis** | 6379 | ✅ | 缓存服务（容器内） |

详细配置请参考：[端口配置说明](./docs/端口配置说明.md)

---

## 🚀 快速开始

### 前置要求

- Node.js 18+
- Python 3.11+
- PostgreSQL 15+
- Docker & Docker Compose (可选)

### 方式1: 快速开始

```bash
# 1. 进入项目目录
cd /root/日本金融项目

# 2. 初始化并启动所有服务
./start-services.sh setup all
./start-services.sh start all

# 3. 启动智能体服务（可选）
./start-agents.sh start
```

### 方式2: 使用统一启动脚本（推荐）

```bash
# 首次部署 - 初始化所有服务
./start-services.sh setup all

# 启动所有基础服务（前端+后端）
./start-services.sh start all

# 启动智能体服务（独立管理）
./start-agents.sh start

# 查看服务状态
./start-services.sh status all
./start-agents.sh status
```

### 方式3: 分模块启动

```bash
# 仅启动后端服务
./start-services.sh start backend

# 仅启动前端服务
./start-services.sh start frontend

# 启动智能体服务
./start-agents.sh start

# 查看日志
./start-services.sh logs backend
./start-services.sh logs frontend
```

### 方式4: Docker Compose

```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

---

## 📡 访问地址

部署成功后，可以通过以下地址访问：

```bash
# 前端页面
http://localhost:8084

# 前端API测试页面
http://localhost:8084/api-test

# 后端API
http://localhost:8090/api/v1

# 后端健康检查
http://localhost:8090/health

# AI分析服务文档
http://localhost:8000/docs

# AI服务健康检查
http://localhost:8000/health
```

---

## ✅ 已完成功能

### 后端API（40+个端点）

#### 📰 文章管理（13个端点）
- [x] 文章列表（分页、筛选、搜索）
- [x] 文章详情
- [x] 创建、更新、删除文章
- [x] 热门文章、特色文章
- [x] 浏览量统计

#### 📊 分析报告（15个端点）
- [x] 分析列表（分页、筛选）
- [x] 分析详情
- [x] 创建、更新、删除分析
- [x] 根据符号查询分析
- [x] 热门分析、最新分析

#### 🔔 Webhook（4个端点）
- [x] n8n文章推送接收
- [x] 市场数据接收
- [x] AI分析结果接收
- [x] Webhook日志查询

#### 👤 作者管理（4个端点）
- [x] 作者列表
- [x] 作者详情
- [x] 创建、更新作者

#### 🏷️ 标签管理（3个端点）
- [x] 标签列表
- [x] 标签详情
- [x] 创建标签

### 🤖 智能体服务

#### 数字货币智能体
- [x] RSS新闻抓取（CoinDesk, Cointelegraph等）
- [x] 正文内容提取和清洗
- [x] LangChain AI重写和优化
- [x] 自动去重和分类
- [x] 数据库存储和API推送

#### 股票智能体
- [x] 多市场新闻抓取（美股、日股、中国股市）
- [x] 智能内容分析和重写
- [x] 市场趋势识别
- [x] 实时数据更新

#### 智能体管理
- [x] 统一启动脚本 (`./start-agents.sh`)
- [x] 自动重启和故障恢复
- [x] 状态监控和日志管理
- [x] 优雅关闭处理

### 前端页面
- [x] API客户端封装
- [x] API测试页面
- [x] 基础页面结构

### 数据库
- [x] Prisma Schema设计
- [x] 6个核心数据表
- [x] Seed测试数据

---

## 📚 文档中心

所有开发文档统一存放在 `docs/` 目录：

| 文档 | 说明 | 大小 |
|------|------|------|
| [README.md](./docs/README.md) | 📚 文档索引中心 | 7.2KB |
| [端口配置说明.md](./docs/端口配置说明.md) | ⭐ 端口规划（必读） | 8.3KB |
| [DEPLOYMENT.md](./docs/DEPLOYMENT.md) | 🚀 部署指南和完成情况 | 8.2KB |
| [IMPLEMENTATION_SUMMARY.md](./docs/IMPLEMENTATION_SUMMARY.md) | 📝 实现总结 | 9.7KB |
| [后端架构设计文档.md](./docs/后端架构设计文档.md) | 🏗️ 架构设计详解 | 41KB |
| [后端开发实施指南.md](./docs/后端开发实施指南.md) | 📖 分步实施指南 | 20KB |
| [前端页面开发文档.md](./docs/前端页面开发文档.md) | 🎨 前端开发规范 | 21KB |
| [生产环境部署文档.md](./docs/生产环境部署文档.md) | 🚢 生产部署指南 | 22KB |
| [常见问题汇总.md](./docs/常见问题汇总.md) | 💡 FAQ | 13KB |

**快速导航**:
```bash
# 查看所有文档
ls docs/

# 新手推荐阅读顺序
1. docs/端口配置说明.md       # 了解端口规划
2. docs/DEPLOYMENT.md          # 快速部署
3. docs/后端开发实施指南.md     # 开发步骤
4. docs/常见问题汇总.md         # 遇到问题时查阅
```

---

## 🎯 开发路线图

### ✅ 已完成（优先级1）
- [x] 后端核心API实现（40+个端点）
- [x] 文章CRUD系统
- [x] 分析报告系统
- [x] Webhook接收逻辑
- [x] 数据库设计和seed
- [x] 前端API对接
- [x] 端口配置（避免冲突）
- [x] Docker Compose配置

### 🚧 进行中（优先级2）
- [ ] AI分析服务完整实现
- [ ] n8n工作流配置
- [ ] 前端页面API集成

### 📋 计划中（优先级3-4）
- [ ] 用户认证系统
- [ ] 评论功能
- [ ] 高级搜索
- [ ] 性能优化
- [ ] 移动端适配
- [ ] 多语言支持

---

## 🛠️ 技术栈

### 前端
- **框架**: Astro 4 (SSR)
- **语言**: TypeScript
- **样式**: Tailwind CSS
- **UI组件**: 待定

### 后端API
- **运行时**: Node.js 18
- **框架**: Express
- **ORM**: Prisma
- **数据库**: PostgreSQL 15
- **缓存**: Redis
- **认证**: JWT

### AI分析服务
- **语言**: Python 3.11
- **框架**: FastAPI
- **AI框架**: LangChain
- **LLM**: OpenAI GPT-4
- **异步**: asyncio + asyncpg

### 自动化
- **工作流**: n8n
- **任务调度**: Cron
- **Webhook**: Express中间件

### 基础设施
- **容器化**: Docker + Docker Compose
- **反向代理**: Nginx (生产环境)
- **日志**: Winston (Node.js) + Python logging
- **监控**: 待配置

---

## 📂 项目结构

```
日本金融项目/
├── docs/                      # 📚 所有开发文档
│   ├── README.md             # 文档索引
│   ├── 端口配置说明.md        # 端口规划
│   ├── DEPLOYMENT.md         # 部署指南
│   └── ...                   # 其他文档
├── backend/                   # 🔧 后端服务
│   ├── src/
│   │   ├── app.js           # Express应用
│   │   ├── routes/          # 路由
│   │   ├── controllers/     # 控制器
│   │   ├── middleware/      # 中间件
│   │   └── config/          # 配置
│   ├── prisma/
│   │   ├── schema.prisma    # 数据库Schema
│   │   └── seed.js          # Seed数据
│   ├── scripts/             # 工具脚本
│   ├── test-api.js          # API测试
│   └── start-dev.sh         # 快速启动
├── ai-analysis/               # 🤖 AI分析服务
│   ├── src/
│   │   ├── main.py          # FastAPI应用
│   │   ├── agents/          # LangChain智能体
│   │   └── services/        # 服务层
│   └── start.py             # 启动脚本
├── src/                       # 🎨 Astro前端
│   ├── pages/               # 页面
│   ├── components/          # 组件
│   └── lib/
│       └── api.ts           # API客户端
├── docker-compose.yml         # 🐳 Docker配置
├── Makefile                   # 🔨 构建脚本
├── test-deployment.sh         # 🧪 部署测试
└── README.md                  # 📖 本文件
```

---

## 🧪 测试

### 后端API测试

```bash
# 使用测试脚本
cd backend
node test-api.js

# 或手动测试
curl http://localhost:8090/health
curl http://localhost:8090/api/v1/articles
```

### 前端测试

访问测试页面：`http://localhost:8084/api-test`

### 完整部署测试

```bash
./test-deployment.sh
```

---

## 🐛 故障排查

### 端口被占用

```bash
# 检查端口占用
sudo netstat -tlnp | grep -E ":(8084|8090|8000|5433)"

# 杀死占用进程
sudo kill -9 <PID>
```

### 前后端无法通信

检查CORS配置：
- 后端: `backend/src/config/index.js` 中的 `cors.origin`
- 前端: `src/lib/api.ts` 中的 `API_BASE_URL`

### 数据库连接失败

```bash
# 检查数据库状态
psql -h localhost -p 5433 -U financial_user -d financial_db

# 检查环境变量
cat backend/.env | grep DATABASE_URL
```

更多问题请参考：[常见问题汇总](./docs/常见问题汇总.md)

---

## 📞 技术支持

### 文档资源
- 📚 [文档中心](./docs/)
- 🔌 [端口配置](./docs/端口配置说明.md)
- 🚀 [部署指南](./docs/DEPLOYMENT.md)
- 💡 [FAQ](./docs/常见问题汇总.md)

### 服务器信息
- **服务器端口总览**: `/root/服务器部署端口说明.md`
- **球探先锋项目**: `/root/bongda-project/`
- **泰国模特项目**: `/root/thaimodel/`

---

## 📄 许可证

本项目为内部项目，暂未开源。

---

## 👥 团队

**日本金融项目开发团队**

---

## 🌟 开始使用

```bash
# 1. 进入项目目录
cd /root/日本金融项目

# 2. 初始化并启动服务
./start-services.sh setup all
./start-services.sh start all

# 3. 启动智能体（可选）
./start-agents.sh start

# 4. 访问服务
# 前端页面: http://localhost:8084
# API接口: http://localhost:8090/api/v1
# API测试: http://localhost:8084/api-test
```

## 📋 常用命令

### 基础服务管理
```bash
# 查看服务状态
./start-services.sh status all

# 查看健康状态
./start-services.sh health

# 重启所有服务
./start-services.sh restart all

# 查看日志
./start-services.sh logs backend
./start-services.sh logs frontend

# 停止服务
./start-services.sh stop all
```

### 智能体服务管理
```bash
# 启动智能体
./start-agents.sh start

# 查看智能体状态
./start-agents.sh status

# 停止智能体
./start-agents.sh stop

# 重启智能体
./start-agents.sh restart
```

**祝您使用愉快！** 🚀

---

<div align="center">

**[⬆ 返回顶部](#financial-insight-jp---日本金融项目)**

Made with ❤️ by 日本金融项目开发团队

</div>

