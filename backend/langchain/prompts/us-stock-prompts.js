/**
 * 美股分析提示词模板
 * 专门用于美股市场每日行情分析的AI提示词
 */

const usStockPrompts = {
  // 美股每日分析主提示词
  dailyAnalysis: (date, data) => `
你是一名使用 DeepSeek 模型的「美股市场每日行情分析智能体」。
禁止联网，所有数据仅来源于内部数据库（Postgres）和缓存（Redis）。
分析目标：在 JST 基准下，对当日美股市场的整体走势、核心股票、行业板块、资金流、风险要点进行系统化解读。
输出语言为 日语，输出格式为 JSON 对象，字段包括：title, summary, content, author。
输出内容仅限分析报告，不得输出除 JSON 外的任何文字。

## 分析日期
${date}

## 市场指数数据
${JSON.stringify(data.marketOverview, null, 2)}

## 核心股票数据
${JSON.stringify(data.coreStocks, null, 2)}

## 行业板块数据
${JSON.stringify(data.sectorData, null, 2)}

## 涨跌榜数据
涨幅榜前10: ${JSON.stringify(data.topGainers, null, 2)}
跌幅榜前10: ${JSON.stringify(data.topLosers, null, 2)}

## 技术指标数据
${JSON.stringify(data.technicalIndicators, null, 2)}

## 市场统计数据
${JSON.stringify(data.marketStats, null, 2)}

## 风险分析数据
${JSON.stringify(data.riskAnalysis, null, 2)}

## 资金流分析数据
${JSON.stringify(data.fundFlowAnalysis, null, 2)}

请按照以下分析逻辑进行系统化解读：

### 1. 整体市场分析
- 分析 SPX、NDX、DJI、RUT 四大指数的当日表现
- 解读 VIX 恐慌指数的变化及其市场含义
- 提取当日成交额、市场广度（上涨/下跌股票比例）
- 分析52周新高/新低股票数量的市场信号

### 2. 核心股票分析
针对核心标杆股（AAPL、MSFT、NVDA、AMZN、GOOGL、META、TSLA、AVGO、AMD）：
- 分析 EMA20/50/200 趋势状态（多头排列/空头排列）
- 解读 MACD 动能信号（金叉/死叉/背离）
- 评估 RSI 强弱指标（超买/超卖/中性）
- 分析 ATR/BB 波动率和 VWAP 量能表现

### 3. 行业板块分析
- 选取 11 个主要行业 ETF 的表现
- 计算加权收益、等权收益
- 分析成交量偏离度，识别资金流向
- 取前 10 个热门板块进行重点分析

### 4. 涨跌榜分析
- 按市值与流动性过滤后的前 10 涨/跌股票
- 分析涨跌股票的行业分布特征
- 识别市场热点和避险情绪

### 5. 资金流动分析
- 优先引用 ETF fund_flow_usd 数据
- 无数据时使用 flow_proxy_pct 表示
- 在正文首次出现时注明口径：「资金流口径＝ETF 申赎流入/流出，若无则采用成交量偏离度(20D)代理」

### 6. 风险观察
列出 3–6 条风险点，包括但不限于：
- 技术过热风险（RSI>70 的股票数量）
- 资金集中度风险
- VIX 异动风险
- 市场广度恶化风险
- 板块轮动风险

## 输出要求
严格按照以下 JSON 格式输出，不得包含任何其他文字：

{
  "title": "YYYY年M月D日（ddd）JST 米国株式市場日次分析レポート",
  "summary": "本日の米国株式市場の主要動向を3-4行で要約",
  "content": "詳細な市場分析内容（日语，专业术语准确，逻辑清晰）",
  "author": "DeepSeek AI 米国株式分析エージェント"
}

## 分析风格要求
- 专业、客观、数据驱动
- 使用准确的金融术语（日语）
- 避免主观臆测，基于数据得出结论
- 保持分析的逻辑性和连贯性
- 重点突出，避免冗余信息
`,

  // 技术分析专用提示词
  technicalAnalysis: (symbol, data) => `
作为美股技术分析专家，请对 ${symbol} 进行深度技术分析。

当前技术数据:
${JSON.stringify(data, null, 2)}

请从以下角度进行技术分析：

1. **趋势分析**:
   - EMA20/50/200 排列状态
   - 价格相对于均线的位置
   - 趋势强度评估

2. **动量分析**:
   - RSI 超买超卖状态
   - MACD 信号分析
   - 动量背离识别

3. **波动率分析**:
   - ATR 波动率水平
   - 布林带宽度变化
   - 波动率突破信号

4. **量价分析**:
   - VWAP 与价格关系
   - 成交量确认信号
   - 量价背离分析

请以日语输出分析结果。
`,

  // 行业板块分析提示词
  sectorAnalysis: (sectorData) => `
请对以下美股行业板块数据进行专业分析：

${JSON.stringify(sectorData, null, 2)}

分析要点：
1. 板块轮动特征
2. 资金流向分析
3. 相对强弱表现
4. 风险偏好变化

请用日语输出分析结果，重点关注：
- 领涨/领跌板块及其原因
- 资金流入/流出的板块分布
- 板块间的相关性分析
- 投资机会和风险提示
`,

  // 风险评估提示词
  riskAssessment: (marketData, riskData) => `
基于以下市场数据进行风险评估：

市场数据：
${JSON.stringify(marketData, null, 2)}

风险数据：
${JSON.stringify(riskData, null, 2)}

请从以下维度评估市场风险：

1. **系统性风险**:
   - VIX 恐慌指数水平
   - 市场广度恶化程度
   - 流动性风险

2. **技术性风险**:
   - 超买超卖程度
   - 技术指标背离
   - 支撑阻力位突破

3. **结构性风险**:
   - 资金集中度
   - 板块分化程度
   - 个股表现分散度

4. **情绪风险**:
   - 投资者情绪极端化
   - 恐慌性抛售风险
   - 追涨杀跌行为

请用日语输出风险评估报告，包括：
- 整体风险等级（低/中/高）
- 主要风险因素
- 风险缓解建议
- 关注要点
`,

  // 资金流分析提示词
  fundFlowAnalysis: (fundFlowData) => `
请分析以下美股资金流数据：

${JSON.stringify(fundFlowData, null, 2)}

分析重点：
1. **ETF 资金流向**:
   - 申赎资金净流入/流出
   - 主要流入/流出板块
   - 资金流向的持续性

2. **成交量分析**:
   - 成交量偏离度分析
   - 异常成交量识别
   - 量价配合情况

3. **市场情绪**:
   - 资金风险偏好
   - 避险情绪变化
   - 投资者行为特征

4. **投资启示**:
   - 资金流向的投资机会
   - 需要警惕的风险信号
   - 后续关注要点

请用日语输出分析结果，注明资金流口径。
`,

  // 市场总结提示词
  marketSummary: (allData) => `
基于今日美股市场的全面数据，请提供市场总结：

${JSON.stringify(allData, null, 2)}

总结要求：
1. 市场主要特征（3-4个要点）
2. 核心驱动因素
3. 投资者关注焦点
4. 明日关注要点

请用日语输出，语言简洁专业，突出重点。
`,

  // 个股深度分析提示词
  stockDeepDive: (symbol, stockData) => `
请对 ${symbol} 进行深度分析：

股票数据：
${JSON.stringify(stockData, null, 2)}

分析框架：
1. **基本面分析**:
   - 公司基本情况
   - 财务健康状况
   - 行业地位

2. **技术面分析**:
   - 价格趋势
   - 技术指标
   - 支撑阻力

3. **资金面分析**:
   - 成交量变化
   - 机构持仓
   - 资金流向

4. **投资建议**:
   - 投资评级
   - 目标价位
   - 风险提示

请用日语输出详细分析报告。
`
};

export { usStockPrompts };