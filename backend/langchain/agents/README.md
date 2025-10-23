# 智能体管理系统

本目录包含了Financial Insight JP项目的所有智能体，包括新闻抓取、市场分析等功能。

> **最新版本**: v2.0 (2025-10-20)  
> **完整文档**: 请查看 [智能体系统完整开发文档v2.0.md](./智能体系统完整开发文档v2.0.md)

## 系统版本

### v2.0 新架构 ⭐ (推荐)
- ✅ **BaseAgent** - 统一智能体基类
- ✅ **BaseDataService** - 统一数据服务基类
- ✅ **EquityDataService** - 股票数据服务（支持美/日/港股）
- ✅ **统一配置管理** - agent.constants.js
- ✅ **数据验证工具** - DataValidator
- ✅ **性能优化** - 批量查询、智能缓存、并行处理

### v1.0 传统架构
- 现有的6个智能体（待逐步迁移到v2.0）

## 智能体列表

### 新闻智能体

#### 1. 数字货币新闻智能体 (crypto-news-agent.js)
- **功能**: RSS聚合 → 正文抓取 → 清洗 → LangChain重写 → 去重 → 入库 → 推送
- **数据源**: CoinDesk, Cointelegraph, CryptoNews等RSS源
- **输出**: 重写后的日语新闻文章
- **版本**: v1.0

#### 2. 股票新闻智能体 (stock-news-agent.js)
- **功能**: 股票相关新闻的抓取和处理
- **数据源**: 各大财经媒体RSS源
- **输出**: 重写后的日语股票新闻
- **版本**: v1.0

### 每日分析智能体

#### 3. 数字货币每日分析智能体 (daily-crypto-analysis.agent.js)
- **功能**: 每日数字货币市场分析
- **数据源**: PostgreSQL + Redis
- **输出**: 日语市场分析报告（包含市场概况、核心资产、板块轮动、资金流向）
- **版本**: v1.0 (优化后)
- **改进**: 修复Prisma导入、更新Redis API、添加多日收益率计算

#### 4. 美股每日分析智能体 (us-stock-daily-analysis.agent.js)
- **功能**: 每日美股市场分析
- **数据源**: PostgreSQL (us_index_daily, us_etf_sector_daily, us_symbol_daily, tech_ind_us_daily) + Redis
- **输出**: 日语美股市场分析报告
- **版本**: v1.0

#### 5. 日股每日分析智能体 (jp-stock-daily-analysis.agent.js)
- **功能**: 每日日股市场分析
- **数据源**: PostgreSQL + Redis
- **输出**: 日语日股市场分析报告
- **版本**: v1.0

#### 6. 港股每日分析智能体 (hk-stock-daily-analysis.agent.js)
- **功能**: 每日港股市场分析
- **数据源**: PostgreSQL + Redis
- **输出**: 日语港股市场分析报告
- **版本**: v1.0

### 个体分析智能体 (30分钟频率)

#### 7. 股票个体分析智能体 v2.0 ⭐ (equity-individual-analysis.agent.v2.js)
- **功能**: 跨市场热门个股深度分析（美股/日股/港股）
- **特性**: 
  - ✅ 继承BaseAgent统一基类
  - ✅ 使用EquityDataService统一数据层
  - ✅ 自动热门股票选择（基于热度评分）
  - ✅ 完整数据分析（日度、技术、基本面、事件）
  - ✅ 智能缓存和批量查询优化
  - ✅ 完整的数据验证
- **数据源**: PostgreSQL + Redis（6个维度）
- **输出**: 日语个股深度分析报告
- **版本**: v2.0 ⭐ 全新架构
- **评分**: 8.5/10（v1.0为4.7/10）

#### 8. 数字货币个体分析智能体 (crypto-individual-analysis.agent.js)
- **功能**: 热门币种个体深度分析
- **特性**:
  - ✅ 自动热门币种选择
  - ✅ 6维数据分析（日度、技术、衍生品、链上、事件、Redis）
  - ✅ 多日收益率自动计算
  - ✅ 智能缓存优化
- **数据源**: PostgreSQL + Redis
- **输出**: 日语币种深度分析报告
- **版本**: v1.0 (优化后)
- **评分**: 9.0/10（优化前7.75/10）

## 快速开始

### v2.0 智能体使用示例

```javascript
// 股票个体分析 v2.0
import EquityIndividualAnalysisAgentV2 from './equity-individual-analysis.agent.v2.js';

const agent = new EquityIndividualAnalysisAgentV2({
  lookbackDays: 30,
  hotPickMethod: 'score'  // 'score' | 'top_turnover' | 'gap_jump'
});

await agent.initialize();

const report = await agent.analyze({
  targetMarket: 'US',      // 'US' | 'JP' | 'HK'
  targetSymbol: 'AAPL',    // 或 null 自动选择热门股票
});

console.log(report);
```

### 启动方式

#### 启动所有智能体
```bash
npm run agents:start
# 或
node langchain/agents/start-all-agents.js
```

#### 启动特定类型的智能体
```bash
# 启动数字货币相关智能体
npm run agents:crypto

# 启动股票相关智能体
npm run agents:stock

# 启动美股智能体
npm run agents:us-stock
```

#### 启动单个智能体
```bash
# v2.0 股票个体分析 (推荐)
node langchain/agents/equity-individual-analysis.agent.v2.js

# 数字货币个体分析 (优化后)
node langchain/agents/crypto-individual-analysis.agent.js

# 数字货币新闻智能体
node langchain/agents/crypto-news-agent.js

# 股票新闻智能体
node langchain/agents/stock-news-agent.js

# 数字货币每日分析智能体
node langchain/agents/daily-crypto-analysis.agent.js

# 美股每日分析智能体
node langchain/agents/us-stock-daily-analysis.agent.js
```

## 智能体管理

### 使用智能体管理器
```bash
# 启动智能体管理器
npm run agents:manager

# 查看帮助
node langchain/agents/start-all-agents.js --help

# 查看状态
node langchain/agents/start-all-agents.js --status
```

### 启动特定智能体
```bash
# 只启动新闻智能体
node langchain/agents/start-all-agents.js crypto-news stock-news

# 只启动分析智能体
node langchain/agents/start-all-agents.js daily-crypto-analysis us-stock-daily-analysis
```

## 配置说明

### 环境变量
确保以下环境变量已正确配置：
- `DATABASE_URL`: PostgreSQL数据库连接
- `REDIS_URL`: Redis缓存连接（v2.0推荐格式）
- `REDIS_HOST`: Redis主机（v1.0兼容）
- `REDIS_PORT`: Redis端口（v1.0兼容）
- `DEEPSEEK_API_KEY`: DeepSeek API密钥
- `DEEPSEEK_BASE_URL`: DeepSeek API基础URL

### v2.0 配置常量
v2.0智能体使用统一的配置文件 `config/agent.constants.js`：
- **热度评分权重**: HEAT_SCORE_WEIGHTS
- **数据阈值**: DATA_THRESHOLDS
- **市场配置**: MARKET_CONFIG
- **缓存配置**: CACHE_CONFIG
- **技术指标阈值**: TECHNICAL_THRESHOLDS

详见：[agent.constants.js](../config/agent.constants.js)

### 定时任务
- **新闻智能体**: 每小时执行一次新闻抓取
- **每日分析智能体**: 每个交易日收盘后执行分析
  - 数字货币: 24小时市场，每日UTC 00:00执行
  - 美股: 每个交易日JST 06:00执行（美东时间收盘后）
  - 日股: 每个交易日JST 16:00执行
  - 港股: 每个交易日JST 17:00执行
- **个体分析智能体**: 每30分钟执行一次
  - 自动选择当前热门股票/币种
  - 生成深度分析报告

## 日志管理

日志文件位置：`langchain/agents/logs/`
- `app.log`: 应用主日志
- `error.log`: 错误日志
- `crypto-news-out.log`: 数字货币新闻智能体输出
- `crypto-news-error.log`: 数字货币新闻智能体错误
- `stock-news-out.log`: 股票新闻智能体输出
- `stock-news-error.log`: 股票新闻智能体错误

## 监控和维护

### 健康检查
智能体管理器提供自动健康检查和重启功能：
- 自动重启失败的智能体（最多3次）
- 每5分钟输出状态报告
- 优雅关闭处理

### 手动重启
```bash
# 重启特定智能体
curl -X POST http://localhost:3000/api/agents/restart/crypto-news

# 停止特定智能体
curl -X POST http://localhost:3000/api/agents/stop/crypto-news
```

## 开发和调试

### 测试模式
```bash
# v2.0 股票个体分析测试 (推荐)
node langchain/agents/test-equity-individual-v2.js

# 数字货币个体分析测试
node langchain/agents/test-crypto-individual-simple.js

# 立即执行分析（用于测试）
node langchain/agents/us-stock-daily-analysis.agent.js --run-now
node langchain/agents/daily-crypto-analysis.agent.js --run-now
```

### 调试模式
设置环境变量 `DEBUG=true` 启用详细日志输出。

## 故障排除

### 常见问题
1. **智能体启动失败**: 检查数据库连接和API密钥配置
2. **分析结果为空**: 检查数据表是否有最新数据
3. **内存使用过高**: 调整智能体并发数量和重启间隔
4. **Redis连接失败**: v2.0需要REDIS_URL格式，v1.0需要REDIS_HOST/PORT
5. **Prisma导入错误**: 使用标准导入 `import { PrismaClient } from '@prisma/client'`
6. **字段不存在错误**: 检查 FIELD_MAPPING 配置，使用正确的字段名

### v2.0 性能优化
- ✅ **智能缓存**: 自动缓存热点数据，TTL分层策略
- ✅ **批量查询**: 一次查询获取多个股票数据
- ✅ **并行处理**: Promise.all 并行获取不同维度数据
- ✅ **数据验证**: 自动验证数据完整性，及时发现问题

### 性能提升对比
| 操作 | v1.0 | v2.0 | 提升 |
|------|------|------|------|
| 热度评分计算 | ~3秒 | ~0.6秒 | ⬆️ 80% |
| 首次分析 | ~5秒 | ~2秒 | ⬆️ 60% |
| 缓存命中分析 | ~5秒 | ~0.5秒 | ⬆️ 90% |

## 文档资源

- **完整开发文档**: [智能体系统完整开发文档v2.0.md](./智能体系统完整开发文档v2.0.md)
- **诊断报告**: [智能体系统检查报告.md](./智能体系统检查报告.md)
- **数字货币补充报告**: [数字货币智能体检查补充报告.md](./数字货币智能体检查补充报告.md)

## 版本历史

### v2.0 (2025-10-20) ⭐
- ✅ 创建 BaseAgent 和 BaseDataService 统一基类
- ✅ 创建 EquityDataService 股票数据服务
- ✅ 重构股票个体分析智能体 v2.0
- ✅ 修复数字货币智能体问题（Prisma导入、Redis API、多日收益率）
- ✅ 创建统一配置常量和数据验证工具
- ✅ 性能优化：批量查询、智能缓存、并行处理
- ✅ 完善错误处理和资源管理
- 📊 整体评分提升：6.2/10 → 8.6/10 (+39%)

### v1.0 (2024-12)
- 初始版本
- 实现6个基础智能体
- 基本的市场分析功能