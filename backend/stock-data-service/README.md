# 美股数据服务架构说明

## 文件结构

### 启动器文件
- **`start-data-collector.js`** - 数据收集器启动器
  - 功能: 启动后台定时数据收集服务
  - 用途: 独立进程运行，负责定时抓取和存储美股数据
  - 启动方式: `node start-data-collector.js`

- **`start-api-server.js`** - API服务器启动器
  - 功能: 启动HTTP API服务，提供RESTful接口
  - 用途: 独立进程运行，为前端和其他服务提供美股数据API
  - 启动方式: `node start-api-server.js`

### 核心服务文件
- **`UsStockService.js`** - 核心业务服务
  - 功能: 数据获取、处理、存储的核心业务逻辑
  - 职责: 
    - 从Polygon.io和Yahoo Finance获取数据
    - 解析和转换数据格式
    - 计算技术指标和热度评分
    - 保存数据到数据库
    - 提供数据查询接口

- **`UsStockAgent.js`** - 定时任务调度器
  - 功能: 定时任务调度器和缓存管理器
  - 职责: 
    - 调度各种定时任务（数据收集、技术指标计算、数据清理等）
    - 管理Redis缓存（热门股票、涨跌幅榜单、板块数据等）
    - 生成AI数据包
    - 监控API配额和系统健康状态
  - 注意: 不直接处理数据，所有数据操作都委托给UsStockService

## 架构设计原则

### 1. 职责分离
- **UsStockService**: 专注于数据业务逻辑
- **UsStockAgent**: 专注于任务调度和缓存管理
- **启动器文件**: 专注于进程管理和服务启动

### 2. 避免重复
- 所有数据收集逻辑统一在UsStockService中
- 技术指标计算统一在UsStockService中
- UsStockAgent只负责调度，不重复实现业务逻辑

### 3. 清晰的依赖关系
```
start-data-collector.js → UsStockAgent → UsStockService
start-api-server.js → UsStockService (通过路由)
```

## 部署方式

### 开发环境
```bash
# 启动数据收集器（后台服务）
node start-data-collector.js

# 启动API服务器（前台服务）
node start-api-server.js
```

### 生产环境
建议使用PM2等进程管理器：
```bash
# 启动数据收集器
pm2 start start-data-collector.js --name "stock-data-collector"

# 启动API服务器
pm2 start start-api-server.js --name "stock-api-server"
```

## 定时任务说明

### 数据收集任务
- 市场总览数据收集: 每小时 (交易时间 9:00-16:00)
- 个股数据收集: 每2小时 (9:30, 11:30, 13:30, 15:30)
- 技术指标计算: 每小时
- 日度数据归档: 每天收盘后 (16:30)

### 系统维护任务
- 缓存更新: 每15分钟
- 健康检查: 每5分钟
- API配额检查: 每分钟
- 数据清理: 每天凌晨2点

## API接口

### 健康检查
- `GET /health` - 服务健康状态

### 市场数据
- `GET /api/us-stock/overview` - 市场总览数据
- `GET /api/us-stock/sectors/rankings` - 板块数据

### 个股数据
- `GET /api/us-stock/snapshot/:symbol` - 个股快照
- `GET /api/us-stock/kline/:symbol` - K线数据
- `GET /api/us-stock/technicals/:symbol` - 技术指标

### 榜单数据
- `GET /api/us-stock/rankings/hot` - 热门股票
- `GET /api/us-stock/rankings/gainers-losers` - 涨跌幅榜单

### 系统管理
- `POST /api/us-stock/collect` - 手动触发数据收集
- `GET /api/us-stock/health` - 详细健康状态
- `GET /api/us-stock/cache/stats` - 缓存统计