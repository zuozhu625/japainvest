# 数字货币数据抓取服务

独立的数字货币数据抓取服务，专门负责从CoinGecko API获取市场数据并存储到数据库中。

## 📁 文件结构

```
crypto-data-service/
├── package.json                    # 项目依赖和脚本
├── ecosystem-crypto.config.js      # PM2 配置文件
├── start-data-service.js          # HTTP API 服务启动器
├── start-crypto-data-agent.js     # 数据收集代理启动器
├── EnhancedCryptoService.js       # 核心数据抓取服务
├── EnhancedCryptoAgent.js         # 定时任务代理
├── enhancedCryptoController.js    # API 控制器
├── logger.js                      # 日志工具
├── logs/                          # 日志文件目录
└── README.md                      # 本文档
```

## 🚀 快速启动

### 方式一：直接启动
```bash
# 启动 HTTP API 服务
npm start

# 启动数据收集代理
npm run start:agent

# 同时启动两个服务
npm run start:all
```

### 方式二：PM2 管理
```bash
# 启动所有服务
npm run pm2:start

# 停止所有服务
npm run pm2:stop

# 重启所有服务
npm run pm2:restart

# 查看日志
npm run pm2:logs
```

## 📊 服务说明

### HTTP API 服务 (端口: 8092)
- **功能**: 提供RESTful API接口
- **健康检查**: `GET /health`
- **手动触发数据收集**: `POST /api/crypto/collect`
- **币池状态查询**: `GET /api/crypto/pools/status`
- **市场概览**: `GET /api/crypto/overview`

### 数据收集代理
- **功能**: 定时自动收集数据
- **收集频率**: 每20分钟
- **池重新评估**: 每小时
- **数据归档**: 每天
- **健康检查**: 每5分钟

## 📈 数据维度

### 基础数据
- 价格、市值、交易量
- 24小时变化率
- 市场排名

### 扩展数据
- 流通供应量、总供应量
- 全稀释市值
- 市场主导地位百分比
- 高低价格区间
- 流动性评分

### 币池管理
- **热门200池**: 市值和交易量排名前200的币种
- **新兴大波动池**: 高波动性的新兴币种

## 🔧 配置说明

主要配置项在 `package.json` 的环境变量中：
- `SERVICE_PORT`: HTTP服务端口 (默认: 8092)
- `COLLECTION_INTERVAL_MINUTES`: 数据收集间隔 (默认: 20分钟)
- `HOT200_MAX_SIZE`: 热门池最大数量 (默认: 200)
- `EMERGING_MAX_SIZE`: 新兴池最大数量 (默认: 60)

## 📝 日志

日志文件存储在 `logs/` 目录下：
- `crypto-data-service-out.log`: HTTP服务输出日志
- `crypto-data-service-error.log`: HTTP服务错误日志
- `crypto-data-agent-out.log`: 数据代理输出日志
- `crypto-data-agent-error.log`: 数据代理错误日志

## 🔍 监控和调试

```bash
# 查看服务状态
curl http://localhost:8092/health

# 查看币池状态
curl http://localhost:8092/api/crypto/pools/status

# 手动触发数据收集
curl -X POST http://localhost:8092/api/crypto/collect

# 查看实时日志
tail -f logs/crypto-data-service-out.log
```

## 🛠️ 故障排除

1. **服务无法启动**
   - 检查端口8092是否被占用
   - 确认数据库连接正常
   - 查看错误日志

2. **数据收集失败**
   - 检查CoinGecko API配额
   - 确认网络连接
   - 查看数据库字段精度设置

3. **内存使用过高**
   - PM2配置中设置了1G内存限制
   - 超出限制会自动重启

## 📋 API 接口

### GET /health
健康检查接口
```json
{
  "status": "OK",
  "service": "Crypto Data Collection Service",
  "port": 8092,
  "timestamp": "2025-10-18T05:45:40.915Z",
  "version": "1.0.0"
}
```

### GET /api/crypto/pools/status
币池状态查询
```json
{
  "success": true,
  "message": "币池状态获取成功",
  "data": {
    "hot200Count": 200,
    "emergingCount": 3,
    "lastUpdate": "2025-10-18T05:45:46.719Z"
  }
}
```

### POST /api/crypto/collect
手动触发数据收集
```json
{
  "success": true,
  "message": "数据收集已完成",
  "data": {
    "timestamp": "2025-10-18T05:45:48.452Z",
    "totalAssets": 250,
    "hot200Count": 200,
    "emergingCount": 3,
    "duration": 567
  }
}
```
