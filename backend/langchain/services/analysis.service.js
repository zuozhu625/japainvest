/**
 * 分析服务
 * 提供统一的 AI 分析接口
 */

const { LangChainConfig } = require('../config/langchain.config');
const { getModelConfig } = require('../config/models.config');
const { logger } = require('../../utils/logger');

class AnalysisService {
  constructor() {
    this.config = new LangChainConfig();
    this.models = this.config.getModels();
    
    // 验证配置
    this.config.validateConfig();
    
    logger.info('AnalysisService 初始化完成');
  }

  /**
   * 数字货币分析
   * @param {string} symbol - 数字货币符号
   * @param {object} data - 市场数据
   * @param {object} options - 分析选项
   * @returns {object} 分析结果
   */
  async analyzeCrypto(symbol, data = {}, options = {}) {
    try {
      const model = this.models.analysis;
      const config = getModelConfig('crypto');
      
      const prompt = this.buildCryptoPrompt(symbol, data, options);
      
      const result = await model.invoke(prompt);
      
      return this.formatAnalysisResult(result, 'crypto', symbol);
      
    } catch (error) {
      logger.error('数字货币分析失败:', error);
      throw new Error(`数字货币分析失败: ${error.message}`);
    }
  }

  /**
   * 股票分析
   * @param {string} symbol - 股票代码
   * @param {object} data - 市场数据
   * @param {object} options - 分析选项
   * @returns {object} 分析结果
   */
  async analyzeStock(symbol, data = {}, options = {}) {
    try {
      const model = this.models.analysis;
      const config = getModelConfig('stock');
      
      const prompt = this.buildStockPrompt(symbol, data, options);
      
      const result = await model.invoke(prompt);
      
      return this.formatAnalysisResult(result, 'stock', symbol);
      
    } catch (error) {
      logger.error('股票分析失败:', error);
      throw new Error(`股票分析失败: ${error.message}`);
    }
  }

  /**
   * 新闻分析
   * @param {string} content - 新闻内容
   * @param {object} metadata - 新闻元数据
   * @returns {object} 分析结果
   */
  async analyzeNews(content, metadata = {}) {
    try {
      const model = this.models.analysis;
      const config = getModelConfig('news');
      
      const prompt = this.buildNewsPrompt(content, metadata);
      
      const result = await model.invoke(prompt);
      
      return this.formatNewsAnalysisResult(result, metadata);
      
    } catch (error) {
      logger.error('新闻分析失败:', error);
      throw new Error(`新闻分析失败: ${error.message}`);
    }
  }

  /**
   * 市场数据分析
   * @param {object} marketData - 市场数据
   * @param {string} type - 数据类型 (crypto/stock)
   * @returns {object} 分析结果
   */
  async analyzeMarketData(marketData, type = 'crypto') {
    try {
      const model = this.models.market || this.models.analysis;
      const config = getModelConfig('market');
      
      const prompt = this.buildMarketDataPrompt(marketData, type);
      
      const result = await model.invoke(prompt);
      
      return this.formatMarketAnalysisResult(result, type);
      
    } catch (error) {
      logger.error('市场数据分析失败:', error);
      throw new Error(`市场数据分析失败: ${error.message}`);
    }
  }

  /**
   * 构建数字货币分析提示词
   */
  buildCryptoPrompt(symbol, data, options) {
    return `
作为专业的数字货币分析师，请分析 ${symbol} 的当前状况。

市场数据:
- 当前价格: ${data.price || 'N/A'}
- 24小时变化: ${data.change24h || 'N/A'}
- 市值: ${data.marketCap || 'N/A'}
- 交易量: ${data.volume || 'N/A'}

技术指标:
${JSON.stringify(data.technicalIndicators || {}, null, 2)}

请提供:
1. 技术分析
2. 基本面分析
3. 市场情绪分析
4. 投资建议 (buy/sell/hold)
5. 目标价格
6. 风险等级 (low/medium/high)
7. 置信度 (0-100)

请以JSON格式返回分析结果。
    `.trim();
  }

  /**
   * 构建股票分析提示词
   */
  buildStockPrompt(symbol, data, options) {
    return `
作为专业的股票分析师，请分析 ${symbol} 的当前状况。

公司信息:
- 公司名称: ${data.companyName || 'N/A'}
- 行业: ${data.sector || 'N/A'}
- 当前价格: ${data.price || 'N/A'}

财务数据:
${JSON.stringify(data.financials || {}, null, 2)}

市场数据:
${JSON.stringify(data.marketData || {}, null, 2)}

请提供:
1. 基本面分析
2. 财务分析
3. 行业分析
4. 技术分析
5. 投资建议 (buy/sell/hold)
6. 目标价格
7. 风险等级 (low/medium/high)
8. 置信度 (0-100)

请以JSON格式返回分析结果。
    `.trim();
  }

  /**
   * 构建新闻分析提示词
   */
  buildNewsPrompt(content, metadata) {
    return `
作为专业的金融新闻分析师，请分析以下新闻内容:

标题: ${metadata.title || 'N/A'}
来源: ${metadata.source || 'N/A'}
发布时间: ${metadata.publishedAt || 'N/A'}

新闻内容:
${content}

请提供:
1. 内容摘要
2. 情感分析 (positive/negative/neutral)
3. 市场影响评估 (high/medium/low)
4. 相关交易符号
5. 关键信息提取
6. 投资建议

请以JSON格式返回分析结果。
    `.trim();
  }

  /**
   * 构建市场数据分析提示词
   */
  buildMarketDataPrompt(marketData, type) {
    return `
作为专业的市场数据分析师，请分析以下${type === 'crypto' ? '数字货币' : '股票'}市场数据:

${JSON.stringify(marketData, null, 2)}

请提供:
1. 趋势分析
2. 波动性评估
3. 关键指标解读
4. 市场情绪
5. 预测建议

请以JSON格式返回分析结果。
    `.trim();
  }

  /**
   * 格式化分析结果
   */
  formatAnalysisResult(result, type, symbol) {
    try {
      const content = result.content || result.text || result;
      const parsed = typeof content === 'string' ? JSON.parse(content) : content;
      
      return {
        symbol,
        type: `${type}-analysis`,
        analysis: parsed,
        timestamp: new Date().toISOString(),
        model: 'gpt-4',
        confidence: parsed.confidence || 85
      };
    } catch (error) {
      // 如果不是JSON格式，返回原始内容
      return {
        symbol,
        type: `${type}-analysis`,
        analysis: {
          content: result.content || result.text || result,
          recommendation: 'hold',
          confidence: 70
        },
        timestamp: new Date().toISOString(),
        model: 'gpt-4'
      };
    }
  }

  /**
   * 格式化新闻分析结果
   */
  formatNewsAnalysisResult(result, metadata) {
    try {
      const content = result.content || result.text || result;
      const parsed = typeof content === 'string' ? JSON.parse(content) : content;
      
      return {
        ...metadata,
        analysis: parsed,
        timestamp: new Date().toISOString(),
        model: 'gpt-4'
      };
    } catch (error) {
      return {
        ...metadata,
        analysis: {
          content: result.content || result.text || result,
          sentiment: 'neutral',
          impact: 'medium'
        },
        timestamp: new Date().toISOString(),
        model: 'gpt-4'
      };
    }
  }

  /**
   * 格式化市场分析结果
   */
  formatMarketAnalysisResult(result, type) {
    try {
      const content = result.content || result.text || result;
      const parsed = typeof content === 'string' ? JSON.parse(content) : content;
      
      return {
        type: `${type}-market-analysis`,
        analysis: parsed,
        timestamp: new Date().toISOString(),
        model: 'gpt-4'
      };
    } catch (error) {
      return {
        type: `${type}-market-analysis`,
        analysis: {
          content: result.content || result.text || result,
          trend: 'neutral'
        },
        timestamp: new Date().toISOString(),
        model: 'gpt-4'
      };
    }
  }
}

module.exports = { AnalysisService };
