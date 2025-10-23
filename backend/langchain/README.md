# LangChain 集成模块

## 📋 概述

本目录包含与 LangChain 相关的所有代码和配置，用于日本金融项目的 AI 分析功能。

## 🏗️ 目录结构

```
langchain/
├── README.md                 # 本文件
├── config/                   # 配置文件
│   ├── langchain.config.js   # LangChain 主配置
│   └── models.config.js      # AI 模型配置
├── services/                 # 服务层
│   ├── analysis.service.js   # 分析服务
│   ├── news.service.js       # 新闻处理服务
│   └── market.service.js     # 市场数据服务
├── chains/                   # 链式处理
│   ├── crypto-analysis.js    # 数字货币分析链
│   ├── stock-analysis.js     # 股票分析链
│   └── news-processing.js    # 新闻处理链
├── prompts/                  # 提示词模板
│   ├── crypto-prompts.js     # 数字货币分析提示词
│   ├── stock-prompts.js      # 股票分析提示词
│   └── news-prompts.js       # 新闻处理提示词
├── tools/                    # 自定义工具
│   ├── market-data.js        # 市场数据获取工具
│   ├── news-scraper.js       # 新闻抓取工具
│   └── technical-indicators.js # 技术指标计算工具
├── agents/                   # AI 智能体
│   ├── crypto-agent.js       # 数字货币分析智能体
│   ├── stock-agent.js        # 股票分析智能体
│   └── market-agent.js       # 市场分析智能体
├── memory/                   # 记忆管理
│   ├── conversation.js       # 对话记忆
│   ├── analysis-history.js   # 分析历史
│   └── user-preferences.js   # 用户偏好
├── utils/                    # 工具函数
│   ├── data-processor.js     # 数据处理工具
│   ├── formatter.js          # 格式化工具
│   └── validator.js          # 验证工具
└── tests/                    # 测试文件
    ├── unit/                 # 单元测试
    └── integration/          # 集成测试
```

## 🚀 功能模块

### 1. 分析服务 (services/)
- **analysis.service.js**: 提供统一的分析接口
- **news.service.js**: 处理新闻内容的 AI 分析
- **market.service.js**: 处理市场数据的 AI 分析

### 2. 处理链 (chains/)
- **crypto-analysis.js**: 数字货币分析处理链
- **stock-analysis.js**: 股票分析处理链
- **news-processing.js**: 新闻内容处理链

### 3. 智能体 (agents/)
- **crypto-agent.js**: 专门处理数字货币分析的 AI 智能体
- **stock-agent.js**: 专门处理股票分析的 AI 智能体
- **market-agent.js**: 综合市场分析智能体

### 4. 工具集 (tools/)
- **market-data.js**: 获取实时市场数据
- **news-scraper.js**: 抓取和分析新闻内容
- **technical-indicators.js**: 计算技术指标

## 📝 使用示例

### 基础配置
```javascript
const { LangChainConfig } = require('./config/langchain.config');
const config = new LangChainConfig();
```

### 分析服务
```javascript
const { AnalysisService } = require('./services/analysis.service');
const analysisService = new AnalysisService();

// 数字货币分析
const cryptoAnalysis = await analysisService.analyzeCrypto('BTC');

// 股票分析
const stockAnalysis = await analysisService.analyzeStock('AAPL');
```

### 智能体使用
```javascript
const { CryptoAgent } = require('./agents/crypto-agent');
const cryptoAgent = new CryptoAgent();

const result = await cryptoAgent.analyze({
  symbol: 'BTC',
  timeframe: '1d',
  indicators: ['RSI', 'MACD', 'Bollinger Bands']
});
```

## 🔧 配置说明

### 环境变量
```bash
# OpenAI API
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4

# 其他 AI 服务
ANTHROPIC_API_KEY=your_anthropic_key
GOOGLE_AI_API_KEY=your_google_ai_key

# LangChain 配置
LANGCHAIN_TRACING=true
LANGCHAIN_API_KEY=your_langchain_api_key
```

## 📊 数据流

1. **输入**: 市场数据、新闻内容、用户查询
2. **处理**: 通过 LangChain 链式处理
3. **分析**: AI 智能体进行深度分析
4. **输出**: 结构化分析结果

## 🧪 测试

```bash
# 运行单元测试
npm test -- langchain/unit

# 运行集成测试
npm test -- langchain/integration

# 运行所有测试
npm test -- langchain
```

## 📚 相关文档

- [LangChain 官方文档](https://docs.langchain.com/)
- [OpenAI API 文档](https://platform.openai.com/docs)
- [项目 API 文档](../docs/API开发文档.md)

## 🤝 贡献指南

1. 遵循现有的代码风格
2. 添加适当的测试
3. 更新相关文档
4. 确保向后兼容性

## 📞 支持

如有问题，请联系开发团队或查看项目文档。
