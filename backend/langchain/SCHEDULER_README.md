# 市场分析调度器使用指南

## 📊 功能概述

市场分析调度器是一个自动化系统，每天日本时间早上7:00生成前一天的市场分析报告，包括：

- 🪙 **数字货币市场**
- 🇨🇳 **A股市场**
- 🇭🇰 **港股市场**
- 🇺🇸 **美股市场**
- 🇯🇵 **日股市场**

## 🚀 快速开始

### 1. 启动调度器

```bash
# 方式一：使用管理脚本（推荐）
./manage-scheduler.sh start

# 方式二：使用PM2直接启动
pm2 start ecosystem.config.js

# 方式三：直接运行（前台运行）
node start-market-scheduler.js
```

### 2. 查看状态

```bash
./manage-scheduler.sh status
```

### 3. 查看日志

```bash
./manage-scheduler.sh logs
```

### 4. 手动执行分析

```bash
./manage-scheduler.sh run
```

### 5. 停止调度器

```bash
./manage-scheduler.sh stop
```

## 📋 管理命令

| 命令 | 功能 | 示例 |
|------|------|------|
| `start` | 启动调度器 | `./manage-scheduler.sh start` |
| `stop` | 停止调度器 | `./manage-scheduler.sh stop` |
| `restart` | 重启调度器 | `./manage-scheduler.sh restart` |
| `status` | 查看状态 | `./manage-scheduler.sh status` |
| `logs` | 查看日志 | `./manage-scheduler.sh logs` |
| `run` | 手动执行分析 | `./manage-scheduler.sh run` |
| `install` | 安装依赖 | `./manage-scheduler.sh install` |
| `help` | 显示帮助 | `./manage-scheduler.sh help` |

## ⏰ 执行时间

- **定时执行**: 每天日本时间早上7:00
- **分析日期**: 前一天的市场数据
- **时区**: Asia/Tokyo

## 📁 输出文件

分析报告保存在 `./output/daily-reports/` 目录下：

```
output/daily-reports/
├── 2024-01-15_crypto_analysis.md      # 数字货币分析
├── 2024-01-15_cn-stock_analysis.md    # A股分析
├── 2024-01-15_hk-stock_analysis.md    # 港股分析
├── 2024-01-15_us-stock_analysis.md    # 美股分析
├── 2024-01-15_jp-stock_analysis.md    # 日股分析
└── 2024-01-15_market_summary.md       # 汇总报告
```

## 📊 报告内容

每个市场的分析报告包含：

### 数字货币市场
- 主要加密货币价格走势
- 市场情绪分析
- 技术指标分析
- 交易量分析

### 股票市场（A股/港股/美股/日股）
- 主要指数表现
- 板块轮动分析
- 个股涨跌榜
- 资金流向分析
- 技术指标分析

## 🔧 配置说明

### 环境变量

确保以下环境变量已正确配置：

```bash
# 数据库配置
DATABASE_URL="postgresql://..."

# Redis配置
REDIS_URL="redis://..."

# API密钥
DEEPSEEK_API_KEY="sk-..."
OPENAI_API_KEY="sk-..."
```

### 依赖要求

- Node.js >= 16.0.0
- PM2 (自动安装)
- PostgreSQL 数据库
- Redis 缓存

## 📝 日志管理

### 日志文件位置

```
logs/
├── market-scheduler.log        # 综合日志
├── market-scheduler-out.log    # 标准输出
└── market-scheduler-error.log  # 错误日志
```

### 查看实时日志

```bash
# 查看所有日志
pm2 logs market-analysis-scheduler

# 查看最近50行
pm2 logs market-analysis-scheduler --lines 50

# 实时跟踪日志
pm2 logs market-analysis-scheduler -f
```

## 🛠️ 故障排除

### 常见问题

1. **调度器无法启动**
   ```bash
   # 检查依赖
   npm install
   
   # 检查配置
   cat .env
   
   # 查看错误日志
   ./manage-scheduler.sh logs
   ```

2. **数据库连接失败**
   ```bash
   # 检查数据库服务
   systemctl status postgresql
   
   # 测试连接
   psql $DATABASE_URL
   ```

3. **Redis连接失败**
   ```bash
   # 检查Redis服务
   systemctl status redis
   
   # 测试连接
   redis-cli ping
   ```

### 重置调度器

```bash
# 停止并删除
pm2 stop market-analysis-scheduler
pm2 delete market-analysis-scheduler

# 清理日志
rm -rf logs/*

# 重新启动
./manage-scheduler.sh start
```

## 📈 监控建议

1. **设置监控告警**
   - 监控PM2进程状态
   - 监控日志错误信息
   - 监控报告生成情况

2. **定期检查**
   - 每周检查生成的报告质量
   - 每月检查系统资源使用情况
   - 定期更新依赖包

3. **备份策略**
   - 定期备份生成的报告
   - 备份配置文件
   - 备份数据库

## 🔄 更新升级

```bash
# 停止调度器
./manage-scheduler.sh stop

# 更新代码
git pull

# 安装新依赖
npm install

# 重启调度器
./manage-scheduler.sh start
```

## 📞 技术支持

如遇到问题，请：

1. 查看日志文件
2. 检查系统状态
3. 验证配置文件
4. 联系技术团队

---

*最后更新: 2024年1月*