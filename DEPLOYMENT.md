# 日本金融项目部署指南

## 🚀 快速开始

### 1. 首次部署

```bash
cd /root/日本金融项目

# 初始化所有服务
./start-services.sh setup all

# 启动所有服务
./start-services.sh start all
```

### 2. 日常使用

```bash
# 启动服务
./start-services.sh start all          # 启动前端和后端
./start-services.sh start backend      # 仅启动后端
./start-services.sh start frontend     # 仅启动前端

# 停止服务
./start-services.sh stop all           # 停止所有服务
./start-services.sh stop backend       # 停止后端
./start-services.sh stop frontend      # 停止前端

# 重启服务
./start-services.sh restart all        # 重启所有服务

# 查看状态
./start-services.sh status all         # 查看所有服务状态
./start-services.sh health             # 健康检查

# 查看日志
./start-services.sh logs backend       # 查看后端日志
./start-services.sh logs frontend      # 查看前端日志
```

## 📋 系统要求

- **操作系统**: Ubuntu 20.04+ / Debian 10+ / CentOS 8+
- **Node.js**: 18+
- **数据库**: PostgreSQL 15+
- **内存**: 最少2GB RAM
- **磁盘**: 最少10GB可用空间

## 🔌 端口配置

| 服务 | 端口 | 说明 |
|------|------|------|
| 前端服务 | 8084 | Astro SSR服务 |
| 后端API | 8090 | Node.js + Express |
| 数据库 | 5433 | PostgreSQL |

## 🌐 访问地址

部署成功后可通过以下地址访问：

- **前端页面**: http://localhost:8084
- **API接口**: http://localhost:8090/api/v1
- **健康检查**: http://localhost:8090/health
- **API测试页面**: http://localhost:8084/api-test

## ⚙️ 配置说明

### 后端配置

后端配置文件位于 `backend/.env`，主要配置项：

```env
# 数据库配置
DATABASE_URL="postgresql://user:password@localhost:5433/dbname"

# 服务配置
PORT=8090
NODE_ENV=development

# API密钥（如果需要）
OPENAI_API_KEY=your_openai_api_key
```

### 前端配置

前端会自动连接到后端API，无需额外配置。

## 🛠️ 智能体服务

智能体服务独立管理，不包含在基础服务中：

```bash
# 启动智能体服务
./start-agents.sh start

# 查看智能体状态
./start-agents.sh status

# 停止智能体服务
./start-agents.sh stop
```

## 🐛 故障排查

### 常见问题

1. **端口被占用**
   ```bash
   # 查看端口占用
   lsof -i:8084
   lsof -i:8090
   
   # 脚本会自动处理，或手动杀死进程
   kill -9 <PID>
   ```

2. **数据库连接失败**
   ```bash
   # 检查PostgreSQL状态
   systemctl status postgresql
   
   # 启动PostgreSQL
   systemctl start postgresql
   
   # 检查配置
   cat backend/.env | grep DATABASE_URL
   ```

3. **服务启动失败**
   ```bash
   # 查看详细日志
   ./start-services.sh logs backend
   ./start-services.sh logs frontend
   
   # 检查服务状态
   ./start-services.sh status all
   ```

4. **依赖安装失败**
   ```bash
   # 清理并重新安装
   ./start-services.sh clean
   ./start-services.sh setup all
   ```

### 日志位置

- **后端日志**: `backend/logs/backend.log`
- **前端日志**: `frontend.log`
- **数据库日志**: 通过 `journalctl -u postgresql` 查看

## 🔄 更新部署

当代码更新后：

```bash
# 停止服务
./start-services.sh stop all

# 拉取最新代码（如果使用Git）
git pull origin main

# 重新安装依赖（如果package.json有变化）
./start-services.sh setup all

# 启动服务
./start-services.sh start all
```

## 📊 性能监控

### 系统资源监控

```bash
# 查看系统资源使用
htop

# 查看磁盘使用
df -h

# 查看内存使用
free -h
```

### 服务监控

```bash
# 健康检查
./start-services.sh health

# 查看服务状态
./start-services.sh status all

# 实时日志监控
./start-services.sh logs backend
```

## 🔒 安全建议

1. **环境变量**: 生产环境请修改默认密钥和密码
2. **防火墙**: 配置防火墙只开放必要端口
3. **HTTPS**: 生产环境建议配置SSL证书
4. **备份**: 定期备份数据库和重要文件
5. **更新**: 定期更新系统和依赖包

## 📞 技术支持

如遇到问题：

1. 查看日志文件获取错误信息
2. 检查系统资源使用情况
3. 验证网络连接和端口状态
4. 参考故障排查部分

---

**注意**: 
- 首次运行请务必执行 `./start-services.sh setup all`
- 智能体服务需要单独管理，使用 `./start-agents.sh`
- 生产环境部署请修改相关配置文件