/**
 * 数字货币分析提示词模板
 */

const cryptoPrompts = {
  // 基础分析提示词
  basicAnalysis: (symbol, data) => `
你是一位专业的数字货币分析师，拥有丰富的加密货币市场经验。请对 ${symbol} 进行全面的技术分析和基本面分析。

当前市场数据:
- 价格: $${data.price || 'N/A'}
- 24小时变化: ${data.change24h || 'N/A'} (${data.changePercent || 'N/A'}%)
- 市值: $${data.marketCap || 'N/A'}
- 24小时交易量: $${data.volume || 'N/A'}
- 流通供应量: ${data.circulatingSupply || 'N/A'}

技术指标:
${JSON.stringify(data.technicalIndicators || {}, null, 2)}

请从以下角度进行分析，并以JSON格式返回结果:

1. **技术分析**:
   - 价格趋势分析
   - 支撑位和阻力位
   - 技术指标解读
   - 图表模式识别

2. **基本面分析**:
   - 项目发展状况
   - 生态系统健康度
   - 团队和技术实力
   - 市场竞争地位

3. **市场情绪分析**:
   - 投资者情绪
   - 社交媒体热度
   - 机构参与度
   - 监管环境

4. **风险评估**:
   - 技术风险
   - 市场风险
   - 监管风险
   - 流动性风险

5. **投资建议**:
   - 投资评级: buy/sell/hold
   - 目标价格区间
   - 风险等级: low/medium/high
   - 置信度: 0-100
   - 投资时间框架: short/medium/long

返回格式:
{
  "technicalAnalysis": {
    "trend": "bullish/bearish/neutral",
    "supportLevels": [价格1, 价格2],
    "resistanceLevels": [价格1, 价格2],
    "indicators": {
      "rsi": "超买/超卖/中性",
      "macd": "看涨/看跌/中性",
      "bollinger": "突破/收缩/中性"
    }
  },
  "fundamentalAnalysis": {
    "projectHealth": "优秀/良好/一般/较差",
    "ecosystem": "描述",
    "team": "描述",
    "competition": "描述"
  },
  "marketSentiment": {
    "investorSentiment": "乐观/中性/悲观",
    "socialBuzz": "高/中/低",
    "institutionalInterest": "高/中/低",
    "regulatoryOutlook": "积极/中性/消极"
  },
  "riskAssessment": {
    "overallRisk": "低/中/高",
    "technicalRisk": "低/中/高",
    "marketRisk": "低/中/高",
    "regulatoryRisk": "低/中/高"
  },
  "investmentRecommendation": {
    "rating": "buy/sell/hold",
    "priceTarget": {
      "min": 最低目标价,
      "max": 最高目标价
    },
    "riskLevel": "low/medium/high",
    "confidence": 0-100,
    "timeHorizon": "short/medium/long",
    "reasoning": "投资理由"
  }
}
  `,

  // 技术分析专用提示词
  technicalAnalysis: (symbol, data) => `
作为技术分析专家，请对 ${symbol} 进行深度技术分析。

价格数据:
- 当前价格: $${data.price}
- 24小时高: $${data.high24h}
- 24小时低: $${data.low24h}
- 24小时变化: ${data.change24h} (${data.changePercent}%)

技术指标:
${JSON.stringify(data.technicalIndicators || {}, null, 2)}

K线数据:
${JSON.stringify(data.candles || {}, null, 2)}

请提供详细的技术分析，包括:

1. **趋势分析**:
   - 短期趋势 (1-7天)
   - 中期趋势 (1-4周)
   - 长期趋势 (1-6个月)

2. **关键价位**:
   - 主要支撑位
   - 主要阻力位
   - 关键突破位

3. **技术指标解读**:
   - RSI超买超卖分析
   - MACD背离信号
   - 移动平均线排列
   - 布林带位置

4. **交易信号**:
   - 买入信号强度
   - 卖出信号强度
   - 持仓建议

5. **风险控制**:
   - 止损位建议
   - 仓位管理建议
   - 风险收益比

请以JSON格式返回分析结果。
  `,

  // 基本面分析专用提示词
  fundamentalAnalysis: (symbol, data) => `
作为基本面分析专家，请对 ${symbol} 进行全面的基本面分析。

项目基本信息:
- 项目名称: ${data.name || 'N/A'}
- 总供应量: ${data.totalSupply || 'N/A'}
- 流通供应量: ${data.circulatingSupply || 'N/A'}
- 市值排名: ${data.marketCapRank || 'N/A'}

项目数据:
${JSON.stringify(data.projectData || {}, null, 2)}

请从以下维度进行分析:

1. **项目基本面**:
   - 技术创新性
   - 应用场景价值
   - 团队背景
   - 开发进度

2. **生态系统**:
   - 合作伙伴
   - 开发者社区
   - 用户基础
   - 应用生态

3. **代币经济学**:
   - 代币分配机制
   - 通胀通缩机制
   - 使用场景
   - 价值捕获

4. **市场竞争**:
   - 竞争对手分析
   - 差异化优势
   - 市场占有率
   - 护城河深度

5. **风险评估**:
   - 技术风险
   - 团队风险
   - 市场风险
   - 监管风险

请以JSON格式返回分析结果。
  `,

  // 市场情绪分析提示词
  sentimentAnalysis: (symbol, data) => `
作为市场情绪分析专家，请对 ${symbol} 的市场情绪进行深度分析。

市场数据:
- 价格: $${data.price}
- 24小时变化: ${data.changePercent}%
- 交易量: $${data.volume}
- 市值: $${data.marketCap}

社交媒体数据:
${JSON.stringify(data.socialData || {}, null, 2)}

新闻情绪数据:
${JSON.stringify(data.newsSentiment || {}, null, 2)}

请分析以下方面:

1. **投资者情绪**:
   - 散户情绪指数
   - 机构投资者态度
   - 大户持仓变化
   - 资金流向

2. **社交媒体情绪**:
   - Twitter/微博热度
   - Reddit讨论热度
   - 情绪倾向分析
   - 关键意见领袖观点

3. **新闻媒体情绪**:
   - 媒体报道倾向
   - 关键词频率分析
   - 新闻影响评级
   - 监管消息影响

4. **市场微观结构**:
   - 订单簿分析
   - 买卖压力对比
   - 流动性状况
   - 交易模式分析

5. **情绪指标**:
   - 恐惧贪婪指数
   - 情绪综合评分
   - 情绪变化趋势
   - 情绪预警信号

请以JSON格式返回分析结果。
  `,

  // 风险评估提示词
  riskAssessment: (symbol, data) => `
作为风险管理专家，请对 ${symbol} 进行全面的风险评估。

基础数据:
- 价格: $${data.price}
- 市值: $${data.marketCap}
- 24小时波动率: ${data.volatility || 'N/A'}
- 最大回撤: ${data.maxDrawdown || 'N/A'}

风险相关数据:
${JSON.stringify(data.riskData || {}, null, 2)}

请评估以下风险维度:

1. **市场风险**:
   - 价格波动风险
   - 流动性风险
   - 相关性风险
   - 系统性风险

2. **技术风险**:
   - 网络安全风险
   - 协议升级风险
   - 智能合约风险
   - 技术落后风险

3. **监管风险**:
   - 政策变化风险
   - 合规风险
   - 法律风险
   - 国际监管风险

4. **项目风险**:
   - 团队风险
   - 开发风险
   - 竞争风险
   - 商业模式风险

5. **操作风险**:
   - 交易所风险
   - 钱包安全风险
   - 私钥管理风险
   - 网络拥堵风险

6. **风险评估结果**:
   - 总体风险等级
   - 风险收益比
   - 风险控制建议
   - 监控指标建议

请以JSON格式返回评估结果。
  `,

  // 投资建议提示词
  investmentAdvice: (symbol, analysis) => `
基于对 ${symbol} 的全面分析，请提供专业的投资建议。

分析摘要:
${JSON.stringify(analysis, null, 2)}

请提供以下投资建议:

1. **投资评级**:
   - 综合评级: 强烈买入/买入/持有/卖出/强烈卖出
   - 短期评级 (1-4周)
   - 中期评级 (1-6个月)
   - 长期评级 (6个月以上)

2. **价格目标**:
   - 保守目标价
   - 合理目标价
   - 乐观目标价
   - 目标达成概率

3. **投资策略**:
   - 入场时机建议
   - 分批建仓策略
   - 止盈止损设置
   - 仓位管理建议

4. **风险控制**:
   - 最大仓位建议
   - 风险预算分配
   - 监控指标设定
   - 退出条件设定

5. **投资理由**:
   - 核心投资逻辑
   - 关键催化因素
   - 风险因素提醒
   - 投资时间框架

6. **替代方案**:
   - 相关投资标的
   - 风险对冲策略
   - 投资组合建议

请以JSON格式返回投资建议。
  `
};

/**
 * 获取提示词模板
 * @param {string} type - 提示词类型
 * @param {object} params - 参数对象
 * @returns {string} 格式化的提示词
 */
function getCryptoPrompt(type, params) {
  const prompt = cryptoPrompts[type];
  if (!prompt) {
    throw new Error(`未找到提示词类型: ${type}`);
  }
  
  if (typeof prompt === 'function') {
    return prompt(params.symbol, params.data);
  }
  
  return prompt;
}

/**
 * 获取所有可用的提示词类型
 * @returns {array} 提示词类型列表
 */
function getAvailablePromptTypes() {
  return Object.keys(cryptoPrompts);
}

module.exports = {
  cryptoPrompts,
  getCryptoPrompt,
  getAvailablePromptTypes
};
