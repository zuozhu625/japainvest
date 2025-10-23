# 日本金融项目 - API开发文档

## 📋 目录
1. [项目概述](#项目概述)
2. [API架构设计](#api架构设计)
3. [认证与权限](#认证与权限)
4. [通用规则](#通用规则)
5. [数字货币API](#数字货币api)
6. [股票API](#股票api)
7. [Webhook接口](#webhook接口)
8. [错误处理](#错误处理)
9. [响应格式](#响应格式)
10. [API使用示例](#api使用示例)
11. [分类指标和字段说明](#分类指标和字段说明)
12. [查询参数说明](#查询参数说明)
13. [最佳实践](#最佳实践)

## 🎯 项目概述

日本金融项目是一个多层次的金融信息平台，提供数字货币新闻、股票新闻、市场分析等功能。采用分层API设计，清晰区分不同类型的内容。

**最后更新**: 2025-10-21  
**当前状态**: ✅ 生产环境运行中（14个服务）

### 技术栈
- **后端**: Node.js + Express + Prisma
- **AI智能体**: LangChain + OpenAI GPT-4
- **数据库**: PostgreSQL
- **缓存**: Redis
- **前端**: Astro + SSR
- **进程管理**: PM2
- **部署**: 生产环境（bongda.site服务器）

## 🏗️ API架构设计

### 分层结构
```
/api/v1/
├── /crypto/                    # 数字货币专用接口（新闻+分析）
│   ├── /news                   # 数字货币新闻
│   ├── /daily-analysis         # 数字货币每日市场分析
│   └── /individual-analysis    # 数字货币个体分析
├── /stock/                     # 股票专用接口（新闻+分析）
│   ├── /news                   # 股票新闻
│   ├── /daily-analysis         # 股票每日市场分析（美股/日股/港股）
│   └── /individual-analysis    # 股票个体分析
├── /articles/                  # 通用文章接口（兼容性）
├── /analysis/                  # 通用分析接口（兼容性）
├── /authors/                   # 作者管理
├── /webhook/                   # Webhook接口
└── /health                     # 健康检查

智能体服务端口：
├── 8091: 数字货币新闻智能体
├── 8092: 股票新闻智能体
├── 8095: 数字货币市场分析智能体
├── 8096: 美股市场分析智能体
├── 8097: 日股市场分析智能体
├── 8098: 港股市场分析智能体
├── 8099: 数字货币个体分析API
└── 8100: 股票个体分析API
```

### 设计原则
1. **类型分离**: 数字货币和股票内容完全分离
2. **RESTful**: 遵循REST API设计规范
3. **版本控制**: 使用URL版本控制
4. **向后兼容**: 保持原有接口兼容性
5. **自动化友好**: 提供专用Webhook端点
6. **微服务架构**: 14个独立服务，职责明确
7. **AI智能体集成**: LangChain驱动的智能内容生成
8. **自动化调度**: 定时任务自动执行分析

## 🔐 认证与权限

### 认证方式
- **API Key**: 用于自动化上传
- **JWT Token**: 用于管理接口
- **无认证**: 公开读取接口

### 权限级别
- **公开**: 所有用户可访问
- **认证**: 需要有效Token
- **管理**: 需要管理员权限

## 📏 通用规则

### 请求格式
- **Content-Type**: `application/json`
- **字符编码**: UTF-8
- **请求大小限制**: 10MB

### 响应格式
```json
{
  "success": true,
  "data": {},
  "pagination": {},
  "message": "操作成功"
}
```

### 分页规则
- **默认页大小**: 10
- **最大页大小**: 50
- **页码**: 从1开始

### 排序规则
- **默认排序**: `publishedAt desc`
- **支持字段**: `publishedAt`, `createdAt`, `viewCount`, `title`
- **排序方向**: `asc`, `desc`

### 时间格式
- **ISO 8601**: `2025-10-16T20:05:00.000Z`
- **时区**: UTC

## 💰 数字货币API

### 基础路径
```
https://japainvest.site/api/v1/crypto/
```

### 新闻接口

#### 1. 获取数字货币新闻列表
```http
GET /api/v1/crypto/news
```

**查询参数**:
- `page` (number): 页码，默认1
- `limit` (number): 每页数量，默认10，最大50
- `subcategory` (string): 子分类
- `status` (string): 状态，默认published
- `featured` (boolean): 是否特色文章
- `symbol` (string): 数字货币符号
- `sortBy` (string): 排序字段，默认publishedAt
- `sortOrder` (string): 排序方向，默认desc

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": "article-id",
      "title": "比特币突破50000美元",
      "summary": "比特币价格突破50000美元大关",
      "content": "详细内容...",
      "category": "crypto-news",
      "subcategory": "市场动向",
      "symbol": "BTC",
      "marketTrend": "up",
      "priceTarget": "55000",
      "author": {
        "id": "author-id",
        "name": "分析师姓名",
        "title": "数字货币分析师"
      },
      "tags": [
        {
          "name": "Bitcoin",
          "color": "#F7931A"
        }
      ],
      "publishedAt": "2025-10-16T20:05:00.000Z",
      "viewCount": 1250
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "pages": 10
  },
  "category": "crypto-news"
}
```

#### 2. 获取单篇数字货币新闻
```http
GET /api/v1/crypto/news/{id}
```

#### 3. 创建数字货币新闻
```http
POST /api/v1/crypto/news
Authorization: Bearer {token}
```

**请求体**:
```json
{
  "title": "比特币突破50000美元",
  "content": "详细内容...",
  "summary": "摘要内容",
  "subcategory": "市场动向",
  "symbol": "BTC",
  "authorId": "author-id",
  "marketTrend": "up",
  "priceTarget": "55000",
  "riskLevel": "medium",
  "tagNames": ["Bitcoin", "市场分析"],
  "status": "published",
  "featured": false,
  "metaTitle": "SEO标题",
  "metaDescription": "SEO描述",
  "keywords": ["比特币", "BTC", "数字货币"]
}
```

#### 4. 更新数字货币新闻
```http
PUT /api/v1/crypto/news/{id}
Authorization: Bearer {token}
```

#### 5. 删除数字货币新闻
```http
DELETE /api/v1/crypto/news/{id}
Authorization: Bearer {token}
```

### 市场数据接口

#### 6. 获取数字货币市场数据
```http
GET /api/v1/crypto/market/{symbol}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "symbol": "BTC",
    "name": "Bitcoin",
    "type": "crypto",
    "price": 50000.00,
    "priceUsd": 50000.00,
    "marketCap": 1000000000000,
    "volume24h": 25000000000,
    "change24h": 2500.00,
    "changePercent": 5.26,
    "high24h": 51000.00,
    "low24h": 47500.00,
    "timestamp": "2025-10-16T20:05:00.000Z"
  },
  "symbol": "BTC",
  "type": "crypto"
}
```

### 分析接口

#### 7. 获取数字货币分析列表
```http
GET /api/v1/crypto/analysis
```

**查询参数**:
- `page` (number): 页码，默认1
- `limit` (number): 每页数量，默认10，最大50
- `symbol` (string): 数字货币符号
- `recommendation` (string): 投资建议 (buy, sell, hold)
- `authorId` (string): 作者ID
- `featured` (boolean): 是否特色分析
- `sortBy` (string): 排序字段，默认publishedAt
- `sortOrder` (string): 排序方向，默认desc

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": "analysis-id",
      "title": "比特币技术分析报告",
      "content": "详细分析内容...",
      "summary": "技术分析摘要",
      "type": "crypto-analysis",
      "symbol": "BTC",
      "symbolName": "Bitcoin",
      "recommendation": "buy",
      "priceTarget": 55000.00,
      "currentPrice": 50000.00,
      "confidence": 85,
      "riskLevel": "medium",
      "technicalIndicators": {
        "rsi": 65,
        "macd": "bullish",
        "support": 48000,
        "resistance": 52000
      },
      "author": {
        "id": "author-id",
        "name": "技术分析师",
        "title": "资深分析师"
      },
      "dataSource": ["TradingView", "CoinMarketCap"],
      "aiModel": "GPT-4",
      "status": "active",
      "featured": true,
      "viewCount": 2500,
      "publishedAt": "2025-10-16T20:05:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 50,
    "pages": 5
  },
  "type": "crypto-analysis"
}
```

#### 8. 获取单篇数字货币分析
```http
GET /api/v1/crypto/analysis/{id}
```

#### 9. 创建数字货币分析
```http
POST /api/v1/crypto/analysis
Authorization: Bearer {token}
```

**请求体**:
```json
{
  "title": "比特币技术分析报告",
  "content": "详细分析内容...",
  "summary": "分析摘要",
  "symbol": "BTC",
  "symbolName": "Bitcoin",
  "recommendation": "buy",
  "priceTarget": 55000.00,
  "currentPrice": 50000.00,
  "targetDate": "2025-12-31T23:59:59.000Z",
  "confidence": 85,
  "riskLevel": "medium",
  "technicalIndicators": {
    "rsi": 65,
    "macd": "bullish",
    "bollinger_bands": {
      "upper": 52000,
      "middle": 50000,
      "lower": 48000
    },
    "support": [48000, 47000],
    "resistance": [52000, 53000]
  },
  "authorId": "author-id",
  "dataSource": ["TradingView", "CoinMarketCap"],
  "aiModel": "GPT-4",
  "status": "active",
  "featured": true
}
```

#### 10. 更新数字货币分析
```http
PUT /api/v1/crypto/analysis/{id}
Authorization: Bearer {token}
```

#### 11. 删除数字货币分析
```http
DELETE /api/v1/crypto/analysis/{id}
Authorization: Bearer {token}
```

#### 12. 获取数字货币分析统计
```http
GET /api/v1/crypto/analysis/stats
```

**查询参数**:
- `symbol` (string): 数字货币符号
- `period` (string): 统计周期 (7d, 30d, 90d)

**响应示例**:
```json
{
  "success": true,
  "data": {
    "total": 80,
    "cryptoAnalysis": 80,
    "stockAnalysis": 0,
    "recommendations": {
      "buy": 45,
      "hold": 25,
      "sell": 10
    },
    "topSymbols": [
      {
        "symbol": "BTC",
        "count": 25
      },
      {
        "symbol": "ETH",
        "count": 20
      }
    ],
    "avgConfidence": 78.5,
    "period": "30d"
  }
}
```

#### 13. 获取分析师表现
```http
GET /api/v1/crypto/analysis/performance
```

**查询参数**:
- `authorId` (string): 分析师ID
- `period` (string): 统计周期

#### 14. 获取预测准确率
```http
GET /api/v1/crypto/analysis/accuracy
```

**查询参数**:
- `symbol` (string): 数字货币符号
- `period` (string): 统计周期

### 搜索接口

#### 15. 搜索数字货币新闻
```http
GET /api/v1/crypto/news/search
```

**查询参数**:
- `q` (string): 搜索关键词（必需）
- `page` (number): 页码
- `limit` (number): 每页数量
- `subcategory` (string): 子分类过滤
- `symbol` (string): 数字货币符号过滤

#### 16. 获取热门数字货币新闻
```http
GET /api/v1/crypto/news/popular
```

#### 17. 根据交易符号获取相关内容
```http
GET /api/v1/crypto/symbols/{symbol}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "symbol": "BTC",
    "type": "crypto",
    "articles": [
      {
        "id": "article-1",
        "title": "比特币新闻1",
        "publishedAt": "2025-10-16T20:05:00.000Z"
      }
    ],
    "analyses": [
      {
        "id": "analysis-1",
        "title": "比特币分析1",
        "recommendation": "buy",
        "publishedAt": "2025-10-16T20:05:00.000Z"
      }
    ],
    "marketData": {
      "price": 50000.00,
      "changePercent": 5.26
    }
  }
}
```

## 📈 股票API

### 基础路径
```
https://japainvest.site/api/v1/stock/
```

### 新闻接口

#### 1. 获取股票新闻列表
```http
GET /api/v1/stock/news
```

**查询参数**:
- `page` (number): 页码，默认1
- `limit` (number): 每页数量，默认10，最大50
- `subcategory` (string): 子分类
- `status` (string): 状态，默认published
- `featured` (boolean): 是否特色文章
- `symbol` (string): 股票代码
- `sector` (string): 行业分类
- `sortBy` (string): 排序字段，默认publishedAt
- `sortOrder` (string): 排序方向，默认desc

#### 2. 创建股票新闻
```http
POST /api/v1/stock/news
Authorization: Bearer {token}
```

**请求体**:
```json
{
  "title": "苹果公司Q3财报超预期",
  "content": "详细内容...",
  "summary": "摘要内容",
  "subcategory": "企业财报",
  "symbol": "AAPL",
  "sector": "科技",
  "companyName": "苹果公司",
  "authorId": "author-id",
  "marketTrend": "up",
  "priceTarget": "200",
  "riskLevel": "low",
  "tagNames": ["Apple", "财报", "科技股"],
  "status": "published",
  "featured": true
}
```

### 市场数据接口

#### 3. 获取股票市场数据
```http
GET /api/v1/stock/market/{symbol}
```

### 分析接口

#### 4. 获取股票分析列表
```http
GET /api/v1/stock/analysis
```

**查询参数**:
- `page` (number): 页码，默认1
- `limit` (number): 每页数量，默认10，最大50
- `symbol` (string): 股票代码
- `sector` (string): 行业分类
- `recommendation` (string): 投资建议 (buy, sell, hold)
- `authorId` (string): 作者ID
- `featured` (boolean): 是否特色分析
- `sortBy` (string): 排序字段，默认publishedAt
- `sortOrder` (string): 排序方向，默认desc

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": "analysis-id",
      "title": "苹果公司基本面分析报告",
      "content": "详细分析内容...",
      "summary": "基本面分析摘要",
      "type": "stock-analysis",
      "symbol": "AAPL",
      "symbolName": "Apple Inc.",
      "sector": "科技",
      "companyName": "苹果公司",
      "recommendation": "buy",
      "priceTarget": 200.00,
      "currentPrice": 180.00,
      "confidence": 90,
      "riskLevel": "low",
      "technicalIndicators": {
        "pe_ratio": 25.5,
        "pb_ratio": 5.2,
        "dividend_yield": 0.5,
        "rsi": 58,
        "macd": "neutral",
        "moving_averages": {
          "ma_50": 175,
          "ma_200": 170
        }
      },
      "author": {
        "id": "author-id",
        "name": "基本面分析师",
        "title": "资深分析师"
      },
      "dataSource": ["Yahoo Finance", "Bloomberg"],
      "aiModel": "GPT-4",
      "status": "active",
      "featured": true,
      "viewCount": 3200,
      "publishedAt": "2025-10-16T20:05:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 30,
    "pages": 3
  },
  "type": "stock-analysis"
}
```

#### 5. 获取单篇股票分析
```http
GET /api/v1/stock/analysis/{id}
```

#### 6. 创建股票分析
```http
POST /api/v1/stock/analysis
Authorization: Bearer {token}
```

**请求体**:
```json
{
  "title": "苹果公司基本面分析报告",
  "content": "详细分析内容...",
  "summary": "分析摘要",
  "symbol": "AAPL",
  "symbolName": "Apple Inc.",
  "sector": "科技",
  "companyName": "苹果公司",
  "recommendation": "buy",
  "priceTarget": 200.00,
  "currentPrice": 180.00,
  "targetDate": "2025-12-31T23:59:59.000Z",
  "confidence": 90,
  "riskLevel": "low",
  "technicalIndicators": {
    "pe_ratio": 25.5,
    "pb_ratio": 5.2,
    "dividend_yield": 0.5,
    "rsi": 58,
    "macd": "neutral",
    "moving_averages": {
      "ma_50": 175,
      "ma_200": 170
    }
  },
  "authorId": "author-id",
  "dataSource": ["Yahoo Finance", "Bloomberg"],
  "aiModel": "GPT-4",
  "status": "active",
  "featured": true
}
```

#### 7. 更新股票分析
```http
PUT /api/v1/stock/analysis/{id}
Authorization: Bearer {token}
```

#### 8. 删除股票分析
```http
DELETE /api/v1/stock/analysis/{id}
Authorization: Bearer {token}
```

#### 9. 获取股票分析统计
```http
GET /api/v1/stock/analysis/stats
```

**查询参数**:
- `symbol` (string): 股票代码
- `sector` (string): 行业分类
- `period` (string): 统计周期 (7d, 30d, 90d)

**响应示例**:
```json
{
  "success": true,
  "data": {
    "total": 70,
    "cryptoAnalysis": 0,
    "stockAnalysis": 70,
    "recommendations": {
      "buy": 40,
      "hold": 20,
      "sell": 10
    },
    "topSymbols": [
      {
        "symbol": "AAPL",
        "count": 15
      },
      {
        "symbol": "TSLA",
        "count": 12
      }
    ],
    "avgConfidence": 82.3,
    "period": "30d"
  }
}
```

#### 10. 获取分析师表现
```http
GET /api/v1/stock/analysis/performance
```

**查询参数**:
- `authorId` (string): 分析师ID
- `period` (string): 统计周期

#### 11. 获取预测准确率
```http
GET /api/v1/stock/analysis/accuracy
```

**查询参数**:
- `symbol` (string): 股票代码
- `sector` (string): 行业分类
- `period` (string): 统计周期

### 行业接口

#### 12. 根据行业获取相关内容
```http
GET /api/v1/stock/sectors/{sector}
```

**查询参数**:
- `limit` (number): 返回数量，默认20

**响应示例**:
```json
{
  "success": true,
  "data": {
    "sector": "科技",
    "type": "stock",
    "articles": [
      {
        "id": "article-1",
        "title": "科技股新闻1",
        "companyName": "苹果公司",
        "symbol": "AAPL"
      }
    ],
    "analyses": [
      {
        "id": "analysis-1",
        "title": "科技股分析1",
        "recommendation": "buy"
      }
    ]
  }
}
```

## 🔗 Webhook接口

### 基础路径
```
https://japainvest.site/api/v1/webhook/
```

### 数字货币新闻Webhook
```http
POST /api/v1/webhook/crypto/news
```

**请求体**:
```json
{
  "source": "crypto-news-source",
  "timestamp": "2025-10-16T20:05:00.000Z",
  "data": {
    "articles": [
      {
        "id": "external-article-id",
        "title": "文章标题",
        "content": "文章内容",
        "summary": "文章摘要",
        "url": "原文链接",
        "source": "新闻源",
        "symbol": "BTC",
        "subcategory": "市场动向",
        "publishedAt": "2025-10-16T20:05:00.000Z",
        "authorId": "author-id",
        "metadata": {
          "category": "crypto-news",
          "tags": ["Bitcoin", "市场分析"]
        }
      }
    ]
  }
}
```

### 股票新闻Webhook
```http
POST /api/v1/webhook/stock/news
```

**请求体**:
```json
{
  "source": "stock-news-source",
  "timestamp": "2025-10-16T20:05:00.000Z",
  "data": {
    "articles": [
      {
        "id": "external-article-id",
        "title": "文章标题",
        "content": "文章内容",
        "summary": "文章摘要",
        "url": "原文链接",
        "source": "新闻源",
        "symbol": "AAPL",
        "sector": "科技",
        "companyName": "苹果公司",
        "subcategory": "企业财报",
        "publishedAt": "2025-10-16T20:05:00.000Z",
        "authorId": "author-id",
        "metadata": {
          "category": "stock-news",
          "tags": ["Apple", "财报"]
        }
      }
    ]
  }
}
```

### 数字货币专家解读Webhook
```http
POST /api/v1/webhook/crypto/expert
```

**请求体**:
```json
{
  "source": "crypto-expert-source",
  "timestamp": "2025-10-16T20:05:00.000Z",
  "data": {
    "analyses": [
      {
        "id": "external-crypto-analysis-id",
        "title": "比特币专家解读报告",
        "content": "专家分析内容...",
        "summary": "专家分析摘要",
        "type": "crypto-analysis",
        "symbol": "BTC",
        "symbolName": "Bitcoin",
        "recommendation": "buy",
        "priceTarget": 55000.00,
        "currentPrice": 50000.00,
        "confidence": 85,
        "riskLevel": "medium",
        "technicalIndicators": {
          "rsi": 65,
          "macd": "bullish",
          "support": 48000,
          "resistance": 52000
        },
        "aiModel": "GPT-4",
        "dataSource": ["TradingView", "CoinMarketCap"],
        "publishedAt": "2025-10-16T20:05:00.000Z",
        "featured": true
      }
    ]
  }
}
```

### 股票专家解读Webhook
```http
POST /api/v1/webhook/stock/expert
```

**请求体**:
```json
{
  "source": "stock-expert-source",
  "timestamp": "2025-10-16T20:05:00.000Z",
  "data": {
    "analyses": [
      {
        "id": "external-stock-analysis-id",
        "title": "苹果公司专家解读报告",
        "content": "专家分析内容...",
        "summary": "专家分析摘要",
        "type": "stock-analysis",
        "symbol": "AAPL",
        "symbolName": "Apple Inc.",
        "sector": "科技",
        "companyName": "苹果公司",
        "recommendation": "buy",
        "priceTarget": 200.00,
        "currentPrice": 180.00,
        "confidence": 90,
        "riskLevel": "low",
        "technicalIndicators": {
          "pe_ratio": 25.5,
          "pb_ratio": 5.2,
          "dividend_yield": 0.5
        },
        "aiModel": "GPT-4",
        "dataSource": ["Yahoo Finance", "Bloomberg"],
        "publishedAt": "2025-10-16T20:05:00.000Z",
        "featured": true
      }
    ]
  }
}
```

### 通用分析报告Webhook（保持兼容性）
```http
POST /api/v1/webhook/analysis
```

**请求体**:
```json
{
  "source": "analysis-source",
  "timestamp": "2025-10-16T20:05:00.000Z",
  "data": {
    "analyses": [
      {
        "id": "external-analysis-id",
        "title": "分析标题",
        "content": "分析内容",
        "summary": "分析摘要",
        "type": "crypto-analysis",
        "symbol": "BTC",
        "symbolName": "Bitcoin",
        "recommendation": "buy",
        "priceTarget": 55000.00,
        "currentPrice": 50000.00,
        "confidence": 85,
        "riskLevel": "medium",
        "technicalIndicators": {
          "rsi": 65,
          "macd": "bullish"
        },
        "aiModel": "GPT-4",
        "dataSource": ["TradingView", "CoinMarketCap"],
        "publishedAt": "2025-10-16T20:05:00.000Z"
      }
    ]
  }
}
```

## ❌ 错误处理

### 错误响应格式
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "错误描述",
    "timestamp": "2025-10-16T20:05:00.000Z",
    "path": "/api/v1/crypto/news",
    "method": "GET"
  }
}
```

### 常见错误代码
- `VALIDATION_ERROR`: 请求参数验证失败
- `NOT_FOUND`: 资源不存在
- `UNAUTHORIZED`: 未授权访问
- `FORBIDDEN`: 权限不足
- `RATE_LIMIT_EXCEEDED`: 请求频率超限
- `INTERNAL_ERROR`: 服务器内部错误

### HTTP状态码
- `200`: 成功
- `201`: 创建成功
- `400`: 请求参数错误
- `401`: 未授权
- `403`: 权限不足
- `404`: 资源不存在
- `429`: 请求频率超限
- `500`: 服务器错误

## 📝 响应格式

### 成功响应
```json
{
  "success": true,
  "data": {},
  "pagination": {},
  "message": "操作成功"
}
```

### 列表响应
```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "pages": 10
  }
}
```

### 单条记录响应
```json
{
  "success": true,
  "data": {
    "id": "record-id",
    "title": "标题",
    "content": "内容"
  }
}
```

## 🔧 API使用示例

### 基础测试
```bash
# 健康检查
curl https://japainvest.site/health

# 获取数字货币新闻
curl https://japainvest.site/api/v1/crypto/news

# 获取数字货币分析
curl https://japainvest.site/api/v1/crypto/analysis

# 获取股票新闻
curl https://japainvest.site/api/v1/stock/news

# 获取股票分析
curl https://japainvest.site/api/v1/stock/analysis

# 获取数字货币统计
curl https://japainvest.site/api/v1/crypto/analysis/stats

# 获取股票统计
curl https://japainvest.site/api/v1/stock/analysis/stats
```

### 数字货币新闻操作示例

#### 获取数字货币新闻列表
```bash
curl -X GET "https://japainvest.site/api/v1/crypto/news?page=1&limit=10&symbol=BTC&subcategory=市场动向"
```

#### 创建数字货币新闻
```bash
curl -X POST "https://japainvest.site/api/v1/crypto/news" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "title": "比特币突破50000美元",
    "content": "详细内容...",
    "summary": "摘要内容",
    "subcategory": "市场动向",
    "symbol": "BTC",
    "authorId": "author-id",
    "marketTrend": "up",
    "priceTarget": "55000",
    "tagNames": ["Bitcoin", "市场分析"]
  }'
```

#### 获取特定币种市场数据
```bash
curl -X GET "https://japainvest.site/api/v1/crypto/market/BTC"
```

### 股票新闻操作示例

#### 获取股票新闻列表
```bash
curl -X GET "https://japainvest.site/api/v1/stock/news?page=1&limit=10&symbol=AAPL&sector=科技"
```

#### 创建股票新闻
```bash
curl -X POST "https://japainvest.site/api/v1/stock/news" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "title": "苹果公司Q3财报超预期",
    "content": "详细内容...",
    "summary": "摘要内容",
    "subcategory": "企业财报",
    "symbol": "AAPL",
    "sector": "科技",
    "companyName": "苹果公司",
    "authorId": "author-id",
    "marketTrend": "up",
    "priceTarget": "200",
    "tagNames": ["Apple", "财报", "科技股"]
  }'
```

#### 根据行业获取股票新闻
```bash
curl -X GET "https://japainvest.site/api/v1/stock/sectors/科技?limit=20"
```

### 分析报告操作示例

#### 获取数字货币分析列表
```bash
curl -X GET "https://japainvest.site/api/v1/crypto/analysis?symbol=BTC&recommendation=buy&limit=10"
```

#### 创建数字货币分析
```bash
curl -X POST "https://japainvest.site/api/v1/crypto/analysis" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "title": "比特币技术分析报告",
    "content": "详细分析内容...",
    "summary": "分析摘要",
    "symbol": "BTC",
    "symbolName": "Bitcoin",
    "recommendation": "buy",
    "priceTarget": 55000.00,
    "currentPrice": 50000.00,
    "confidence": 85,
    "technicalIndicators": {
      "rsi": 65,
      "macd": "bullish",
      "support": 48000,
      "resistance": 52000
    },
    "authorId": "author-id"
  }'
```

#### 获取股票分析列表
```bash
curl -X GET "https://japainvest.site/api/v1/stock/analysis?symbol=AAPL&sector=科技&recommendation=buy"
```

#### 创建股票分析
```bash
curl -X POST "https://japainvest.site/api/v1/stock/analysis" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "title": "苹果公司基本面分析报告",
    "content": "详细分析内容...",
    "summary": "分析摘要",
    "symbol": "AAPL",
    "symbolName": "Apple Inc.",
    "sector": "科技",
    "companyName": "苹果公司",
    "recommendation": "buy",
    "priceTarget": 200.00,
    "currentPrice": 180.00,
    "confidence": 90,
    "technicalIndicators": {
      "pe_ratio": 25.5,
      "pb_ratio": 5.2,
      "dividend_yield": 0.5
    },
    "authorId": "author-id"
  }'
```

### Webhook接口使用示例

#### 数字货币新闻Webhook
```bash
curl -X POST "https://japainvest.site/api/v1/webhook/crypto/news" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "crypto-news-source",
    "timestamp": "2025-10-16T20:05:00.000Z",
    "data": {
      "articles": [
        {
          "id": "external-article-id",
          "title": "文章标题",
          "content": "文章内容",
          "summary": "文章摘要",
          "url": "原文链接",
          "source": "新闻源",
          "symbol": "BTC",
          "subcategory": "市场动向",
          "publishedAt": "2025-10-16T20:05:00.000Z",
          "metadata": {
            "category": "crypto-news",
            "tags": ["Bitcoin", "市场分析"]
          }
        }
      ]
    }
  }'
```

#### 股票新闻Webhook
```bash
curl -X POST "https://japainvest.site/api/v1/webhook/stock/news" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "stock-news-source",
    "timestamp": "2025-10-16T20:05:00.000Z",
    "data": {
      "articles": [
        {
          "id": "external-article-id",
          "title": "文章标题",
          "content": "文章内容",
          "summary": "文章摘要",
          "url": "原文链接",
          "source": "新闻源",
          "symbol": "AAPL",
          "sector": "科技",
          "companyName": "苹果公司",
          "subcategory": "企业财报",
          "publishedAt": "2025-10-16T20:05:00.000Z",
          "metadata": {
            "category": "stock-news",
            "tags": ["Apple", "财报"]
          }
        }
      ]
    }
  }'
```

#### 数字货币专家解读Webhook
```bash
curl -X POST "https://japainvest.site/api/v1/webhook/crypto/expert" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "crypto-expert-source",
    "timestamp": "2025-10-16T20:05:00.000Z",
    "data": {
      "analyses": [
        {
          "id": "crypto-expert-001",
          "title": "比特币专家深度解读报告",
          "content": "专家详细分析内容...",
          "summary": "专家分析摘要",
          "symbol": "BTC",
          "symbolName": "Bitcoin",
          "recommendation": "buy",
          "priceTarget": 60000.00,
          "currentPrice": 50000.00,
          "confidence": 90,
          "riskLevel": "medium",
          "technicalIndicators": {
            "rsi": 70,
            "macd": "strong_bullish",
            "support": 48000,
            "resistance": 55000
          },
          "aiModel": "GPT-4",
          "dataSource": ["TradingView", "CoinMarketCap"],
          "publishedAt": "2025-10-16T20:05:00.000Z",
          "featured": true
        }
      ]
    }
  }'
```

#### 股票专家解读Webhook
```bash
curl -X POST "https://japainvest.site/api/v1/webhook/stock/expert" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "stock-expert-source",
    "timestamp": "2025-10-16T20:05:00.000Z",
    "data": {
      "analyses": [
        {
          "id": "stock-expert-001",
          "title": "苹果公司专家深度解读报告",
          "content": "专家详细分析内容...",
          "summary": "专家分析摘要",
          "symbol": "AAPL",
          "symbolName": "Apple Inc.",
          "sector": "科技",
          "companyName": "苹果公司",
          "recommendation": "buy",
          "priceTarget": 220.00,
          "currentPrice": 180.00,
          "confidence": 92,
          "riskLevel": "low",
          "technicalIndicators": {
            "pe_ratio": 24.8,
            "pb_ratio": 5.1,
            "dividend_yield": 0.6,
            "rsi": 62
          },
          "aiModel": "GPT-4",
          "dataSource": ["Yahoo Finance", "Bloomberg"],
          "publishedAt": "2025-10-16T20:05:00.000Z",
          "featured": true
        }
      ]
    }
  }'
```

### 搜索和过滤示例

#### 搜索数字货币新闻
```bash
curl -X GET "https://japainvest.site/api/v1/crypto/news/search?q=比特币&symbol=BTC&subcategory=市场动向"
```

#### 搜索股票新闻
```bash
curl -X GET "https://japainvest.site/api/v1/stock/news/search?q=苹果&symbol=AAPL&sector=科技"
```

#### 获取热门内容
```bash
# 热门数字货币新闻
curl -X GET "https://japainvest.site/api/v1/crypto/news/popular?limit=10"

# 热门股票新闻
curl -X GET "https://japainvest.site/api/v1/stock/news/popular?limit=10"
```

#### 根据交易符号获取相关内容
```bash
# 获取比特币相关内容
curl -X GET "https://japainvest.site/api/v1/crypto/symbols/BTC"

# 获取苹果股票相关内容
curl -X GET "https://japainvest.site/api/v1/stock/symbols/AAPL"
```

### 统计和分析示例

#### 获取分析统计
```bash
# 数字货币分析统计
curl -X GET "https://japainvest.site/api/v1/crypto/analysis/stats?period=30d"

# 股票分析统计
curl -X GET "https://japainvest.site/api/v1/stock/analysis/stats?period=30d"
```

#### 获取分析师表现
```bash
curl -X GET "https://japainvest.site/api/v1/crypto/analysis/performance?authorId=author-id&period=30d"
```

#### 获取预测准确率
```bash
curl -X GET "https://japainvest.site/api/v1/crypto/analysis/accuracy?symbol=BTC&period=30d"
```

## 📊 分类指标和字段说明

### 主要分类字段
- `category`: `"crypto-news"` | `"stock-news"` | `"expert-insight"`
- `type`: `"crypto-analysis"` | `"stock-analysis"`
- `symbol`: 具体交易符号 (BTC, ETH, AAPL, TSLA等)

### 子分类设计

#### 数字货币新闻子分类
- `市场动向` - 价格波动、市场趋势
- `技术动向` - 区块链技术、升级
- `政策动向` - 监管政策、合规
- `项目动态` - 新项目、合作、融资
- `DeFi生态` - DeFi协议、流动性

#### 股票新闻子分类
- `企业财报` - 季度/年度财报
- `股价异动` - 价格波动、交易量
- `行业动态` - 行业发展趋势
- `并购重组` - 企业并购、重组
- `政策影响` - 政策对行业影响

### 字段说明

#### 数字货币新闻特有字段
- `symbol`: 数字货币符号 (BTC, ETH, ADA等)
- `subcategory`: 数字货币子分类

#### 股票新闻特有字段
- `symbol`: 股票代码 (AAPL, 7203等)
- `sector`: 行业分类
- `companyName`: 公司名称
- `subcategory`: 股票子分类

#### 通用字段
- `title`: 文章标题
- `content`: 文章内容
- `summary`: 文章摘要
- `authorId`: 作者ID
- `marketTrend`: 市场趋势 (up/down/neutral)
- `priceTarget`: 目标价格
- `riskLevel`: 风险等级 (low/medium/high)

## 📝 查询参数说明

### 通用参数
- `page`: 页码，默认1
- `limit`: 每页数量，默认10，最大50
- `sortBy`: 排序字段（publishedAt, createdAt, viewCount, title）
- `sortOrder`: 排序方向（asc, desc）

### 数字货币参数
- `symbol`: 数字货币符号（BTC, ETH, ADA等）
- `subcategory`: 子分类（市场动向, 技术动向, 政策动向等）

### 股票参数
- `symbol`: 股票代码（AAPL, 7203等）
- `sector`: 行业分类（科技, 金融, 医疗等）
- `companyName`: 公司名称

### 分析参数
- `type`: 分析类型（crypto-analysis, stock-analysis）
- `recommendation`: 投资建议（buy, sell, hold）
- `confidence`: 置信度范围
- `period`: 统计周期（7d, 30d, 90d）

## 🚀 最佳实践

### 1. 认证管理
- 使用环境变量存储API Token
- 定期轮换Token
- 为不同环境使用不同的Token

### 2. 错误处理
- 检查响应状态码
- 处理网络错误
- 实现重试机制

### 3. 性能优化
- 使用分页获取大量数据
- 缓存频繁访问的数据
- 合理设置请求频率

### 4. 数据验证
- 验证输入参数
- 检查响应数据完整性
- 处理数据类型转换

## ✅ 优势

1. **清晰分类**: 数字货币和股票内容完全分离
2. **专用接口**: 每种类型都有优化的专用接口
3. **灵活查询**: 支持按符号、行业、分类等多维度查询
4. **向后兼容**: 保持原有接口的兼容性
5. **自动化友好**: 提供专用的webhook端点
6. **扩展性强**: 易于添加新的分类和字段

### 环境信息
- **生产环境**: https://japainvest.site
- **API版本**: v1
- **文档版本**: 1.0.0
- **最后更新**: 2025-10-16

## 📞 支持

如有问题或建议，请联系开发团队。
