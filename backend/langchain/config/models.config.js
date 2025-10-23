/**
 * AI 模型配置文件
 * 定义不同用途的 AI 模型配置
 */

const modelConfigs = {
  // 数字货币分析模型
  crypto: {
    model: 'deepseek-chat',
    temperature: 0.3,
    maxTokens: 2000,
    systemPrompt: '你是一位专业的数字货币分析师，擅长技术分析和基本面分析。',
    features: ['technical_analysis', 'fundamental_analysis', 'market_sentiment']
  },
  
  // 股票分析模型
  stock: {
    model: 'deepseek-chat',
    temperature: 0.2,
    maxTokens: 2500,
    systemPrompt: '你是一位专业的股票分析师，擅长基本面分析、财务分析和行业分析。',
    features: ['fundamental_analysis', 'financial_analysis', 'sector_analysis']
  },
  
  // 新闻分析模型
  news: {
    model: 'deepseek-chat',
    temperature: 0.1,
    maxTokens: 1500,
    systemPrompt: '你是一位专业的金融新闻分析师，能够准确提取和分析新闻内容。',
    features: ['content_extraction', 'sentiment_analysis', 'impact_assessment']
  },
  
  // 市场数据模型
  market: {
    model: 'deepseek-chat',
    temperature: 0.1,
    maxTokens: 1000,
    systemPrompt: '你是一位专业的市场数据分析师，能够解读各种市场指标。',
    features: ['data_interpretation', 'trend_analysis', 'pattern_recognition']
  },
  
  // 风险评估模型
  risk: {
    model: 'deepseek-chat',
    temperature: 0.1,
    maxTokens: 1200,
    systemPrompt: '你是一位专业的风险管理分析师，擅长评估投资风险。',
    features: ['risk_assessment', 'volatility_analysis', 'portfolio_optimization']
  },
  
  // 快速分析模型
  quick: {
    model: 'deepseek-chat',
    temperature: 0.2,
    maxTokens: 800,
    systemPrompt: '你是一位金融分析师，能够快速提供简洁的分析。',
    features: ['quick_analysis', 'summary_generation']
  },
  
  // 深度分析模型
  deep: {
    model: 'deepseek-chat',
    temperature: 0.1,
    maxTokens: 4000,
    systemPrompt: '你是一位资深的金融分析专家，能够进行深度的多维度分析。',
    features: ['deep_analysis', 'comprehensive_review', 'strategic_insights']
  }
};

/**
 * 获取模型配置
 * @param {string} type - 模型类型
 * @returns {object} 模型配置
 */
function getModelConfig(type) {
  return modelConfigs[type] || modelConfigs.analysis;
}

/**
 * 获取所有模型配置
 * @returns {object} 所有模型配置
 */
function getAllModelConfigs() {
  return modelConfigs;
}

/**
 * 验证模型类型
 * @param {string} type - 模型类型
 * @returns {boolean} 是否有效
 */
function isValidModelType(type) {
  return Object.keys(modelConfigs).includes(type);
}

/**
 * 获取模型特性
 * @param {string} type - 模型类型
 * @returns {array} 模型特性列表
 */
function getModelFeatures(type) {
  const config = getModelConfig(type);
  return config.features || [];
}

module.exports = {
  getModelConfig,
  getAllModelConfigs,
  isValidModelType,
  getModelFeatures,
  modelConfigs
};
