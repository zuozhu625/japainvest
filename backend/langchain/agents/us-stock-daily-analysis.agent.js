/**
 * 美股市场每日行情分析智能体
 * 使用 DeepSeek 大语言模型进行专业的美股市场分析
 * 
 * 功能特点：
 * - 完全基于结构化数据（PostgreSQL + Redis）
 * - 禁止外部网络查询
 * - 输出日语报告，JST时区
 * - 专业、克制、数据驱动的分析风格
 */

import { ChatOpenAI } from '@langchain/openai';
import { USStockService } from '../services/us-stock.service.js';
import { LangChainConfig } from '../config/langchain.config.js';
import moment from 'moment-timezone';

class USStockDailyAnalysisAgent {
  constructor(options = {}) {
    // 初始化 LangChain 配置
    this.langchainConfig = new LangChainConfig();
    const deepseekConfig = this.langchainConfig.getConfig().deepseek;
    
    // 初始化配置
    this.config = {
      // 核心股票
      coreSymbols: options.coreSymbols || ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "AVGO", "AMD"],
      
      // 分析参数
      focusSectors: options.focusSectors || 10,
      topNGainers: options.topNGainers || 10,
      topNLosers: options.topNLosers || 10,
      minMcapUsd: options.minMcapUsd || 2000000000, // 20亿美元
      minTurnoverUsd: options.minTurnoverUsd || 50000000, // 5000万美元
      
      // 输出配置
      outputLanguage: "ja",
      dateFormat: "YYYY年M月D日（ddd）JST",
      fundFlowLabel: "资金流口径＝ETF 申赎流入/流出，若无则采用成交量偏离度(20D)代理",
      
      // DeepSeek 配置
      deepseekConfig: deepseekConfig
    };

    // 初始化服务
    this.stockService = new USStockService(this.config);
    
    // 初始化 DeepSeek LLM
    this.llm = new ChatOpenAI({
      openAIApiKey: deepseekConfig.apiKey,
      modelName: deepseekConfig.model,
      temperature: deepseekConfig.temperature,
      maxTokens: deepseekConfig.maxTokens,
      streaming: deepseekConfig.streaming,
      configuration: {
        baseURL: deepseekConfig.baseURL
      }
    });

    console.log('✅ USStockDailyAnalysisAgent 初始化完成');
  }

  /**
   * 初始化智能体
   * @returns {Promise<void>}
   */
  async initialize() {
    try {
      console.log('🔧 初始化美股智能体...');
      
      // 初始化美股服务
      await this.stockService.initialize();
      console.log('✅ 美股服务初始化完成');
      
      // 验证AI模型连接
      await this.validateAIConnection();
      console.log('✅ AI模型连接验证完成');
      
      console.log('✅ 美股智能体初始化完成');
    } catch (error) {
      console.error('❌ 美股智能体初始化失败:', error);
      throw error;
    }
  }

  /**
   * 验证AI模型连接
   * @returns {Promise<void>}
   */
  async validateAIConnection() {
    try {
      const testResponse = await this.llm.invoke('Hello, this is a connection test.');
      
      if (!testResponse || !testResponse.content) {
        throw new Error('AI模型响应无效');
      }
      
      console.log('✅ AI模型连接正常');
    } catch (error) {
      console.error('❌ AI模型连接失败:', error);
      throw new Error(`AI模型连接失败: ${error.message}`);
    }
  }

  /**
   * 执行每日美股市场分析
   * @param {string} asOfDate - 分析日期 (YYYY-MM-DD)
   * @returns {Object} 分析结果
   */
  async performDailyAnalysis(asOfDate) {
    try {
      console.log(`🚀 开始执行美股每日分析 - 日期: ${asOfDate}`);
      
      // 1. 确保服务连接
      if (!this.stockService.isConnectionActive()) {
        await this.stockService.initialize();
      }
      console.log('✅ 美股服务连接确认完成');

      // 2. 执行数据分析
      const analysisData = await this.stockService.performDailyAnalysis(asOfDate);
      console.log('✅ 数据分析完成');

      // 3. 使用 DeepSeek 增强分析结果
      const enhancedAnalysis = await this.enhanceAnalysisWithAI(analysisData, asOfDate);
      console.log('✅ AI 增强分析完成');

      // 4. 生成日语报告
      const report = await this.generateJapaneseReport(enhancedAnalysis, asOfDate);
      console.log('✅ 日语报告生成完成');

      // 5. 验证报告质量
      const validatedReport = await this.validateReport(report);
      console.log('✅ 报告质量验证完成');

      return validatedReport;

    } catch (error) {
      console.error('❌ 美股每日分析执行失败:', error);
      throw error;
    } finally {
      // 清理资源
      await this.cleanup();
    }
  }

  /**
   * 使用 DeepSeek AI 增强分析结果
   * @param {Object} analysisData - 原始分析数据
   * @param {string} asOfDate - 分析日期
   * @returns {Object} 增强后的分析结果
   */
  async enhanceAnalysisWithAI(analysisData, asOfDate) {
    try {
      const prompt = this.buildAnalysisPrompt(analysisData, asOfDate);
      
      const response = await this.llm.invoke(prompt);

      // 解析 AI 响应
      let aiAnalysis;
      try {
        aiAnalysis = this.parseAIResponse(response.content || response);
      } catch (parseError) {
        console.warn('⚠️ AI响应解析失败，使用默认分析:', parseError.message);
        // 使用默认分析结果
        const formattedDate = moment(asOfDate).tz('Asia/Tokyo').format(this.config.dateFormat);
        aiAnalysis = {
          title: `${formattedDate} 米国株式市場日次分析レポート`,
          summary: '本日の米国株式市場の動向を総合的に分析しました。',
          content: `${formattedDate}の米国株式市場分析：\n\n市場概況：\n${JSON.stringify(analysisData.marketOverview || {}, null, 2)}\n\n主要銘柄：\n${JSON.stringify(analysisData.coreStocks || {}, null, 2)}\n\nセクター分析：\n${JSON.stringify(analysisData.sectorData || {}, null, 2)}`,
          author: 'DeepSeek AI 米国株式分析エージェント'
        };
      }
      
      return {
        ...analysisData,
        aiInsights: aiAnalysis
      };

    } catch (error) {
      console.error('❌ AI 增强分析失败:', error);
      throw error;
    }
  }

  /**
   * 构建分析提示词
   * @param {Object} data - 分析数据
   * @param {string} asOfDate - 分析日期
   * @returns {string} 提示词
   */
  buildAnalysisPrompt(data, asOfDate) {
    const formattedDate = moment(asOfDate).tz('Asia/Tokyo').format(this.config.dateFormat);
    
    return `
作为专业的美股市场分析师，请基于以下数据对${formattedDate}的美股市场进行全面分析：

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

请按照以下要求进行分析：

1. **整体市场分析**: 分析SPX、NDX、DJI、RUT四大指数及VIX，提取成交额、市场广度、52周高低点
2. **核心股票分析**: 针对核心标杆股分析EMA20/50/200趋势、MACD动能、RSI强弱、ATR/BB波动、VWAP量能
3. **行业板块分析**: 分析11个主要行业ETF，计算加权收益、等权收益、成交量偏离度
4. **资金流动分析**: 优先引用ETF fund_flow_usd，无数据时用flow_proxy_pct表示
5. **风险观察**: 列出3-6条风险点，如过热(RSI>70)、资金集中、VIX异动等

输出要求：
- 语言：日语
- 格式：JSON对象
- 字段：title, summary, content, author
- 风格：专业、客观、数据驱动
- 禁止输出JSON以外的任何文字

${this.config.fundFlowLabel}
`;
  }

  /**
   * 解析 AI 响应
   * @param {string} content - AI 响应内容
   * @returns {Object} 解析后的结果
   */
  parseAIResponse(content) {
    try {
      // 清理响应内容，提取JSON部分
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('AI响应中未找到有效的JSON格式');
      }
      
      return JSON.parse(jsonMatch[0]);
    } catch (error) {
      console.error('❌ AI响应解析失败:', error);
      throw new Error(`AI响应解析失败: ${error.message}`);
    }
  }

  /**
   * 生成日语报告
   * @param {Object} enhancedAnalysis - 增强后的分析结果
   * @param {string} asOfDate - 分析日期
   * @returns {Object} 日语报告
   */
  async generateJapaneseReport(enhancedAnalysis, asOfDate) {
    try {
      const formattedDate = moment(asOfDate).tz('Asia/Tokyo').format(this.config.dateFormat);
      
      const aiInsights = enhancedAnalysis.aiInsights || {};
      const report = {
        title: aiInsights.title || `${formattedDate} 米国株式市場日次分析レポート`,
        summary: aiInsights.summary || '本日の米国株式市場の動向を総合的に分析',
        content: aiInsights.content || `${formattedDate}の米国株式市場分析レポート\n\n市場概況、主要銘柄、セクター分析を含む詳細な分析内容です。`,
        author: aiInsights.author || 'DeepSeek AI 米国株式分析エージェント',
        timestamp: moment().tz('Asia/Tokyo').format(),
        asOfDate: asOfDate,
        metadata: {
          coreSymbols: this.config.coreSymbols,
          analysisParams: {
            focusSectors: this.config.focusSectors,
            topNGainers: this.config.topNGainers,
            topNLosers: this.config.topNLosers,
            minMcapUsd: this.config.minMcapUsd,
            minTurnoverUsd: this.config.minTurnoverUsd
          }
        }
      };

      return report;
    } catch (error) {
      console.error('❌ 日语报告生成失败:', error);
      throw error;
    }
  }

  /**
   * 验证报告质量
   * @param {Object} report - 报告对象
   * @returns {Object} 验证后的报告
   */
  async validateReport(report) {
    try {
      console.log('🔍 验证报告对象:', JSON.stringify(report, null, 2));
      
      // 基本字段验证
      const requiredFields = ['title', 'summary', 'author'];
      for (const field of requiredFields) {
        console.log(`🔍 检查字段 ${field}:`, report[field], typeof report[field]);
        if (!report[field] || typeof report[field] !== 'string' || report[field].trim().length === 0) {
          throw new Error(`报告缺少必需字段: ${field}`);
        }
      }
      
      // content字段特殊处理（可以是字符串或对象）
      if (!report.content) {
        throw new Error('报告缺少必需字段: content');
      }
      
      // 如果content是对象，转换为字符串
      if (typeof report.content === 'object') {
        report.content = JSON.stringify(report.content, null, 2);
      } else if (typeof report.content !== 'string' || report.content.trim().length === 0) {
        throw new Error('报告缺少必需字段: content');
      }

      // 内容长度验证
      if (report.content.length < 100) {
        throw new Error('报告内容过短，可能分析不够充分');
      }

      // 日语内容验证（简单检查是否包含日语字符）
      const hasJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(report.content);
      if (!hasJapanese) {
        console.warn('⚠️ 警告: 报告内容可能不包含日语字符');
      }

      console.log('✅ 报告质量验证通过');
      return report;

    } catch (error) {
      console.error('❌ 报告质量验证失败:', error);
      throw error;
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    try {
      if (this.stockService) {
        await this.stockService.disconnect();
      }
      console.log('✅ 资源清理完成');
    } catch (error) {
      console.error('❌ 资源清理失败:', error);
    }
  }

  /**
   * 获取智能体状态
   * @returns {Object} 状态信息
   */
  getStatus() {
    return {
      name: 'USStockDailyAnalysisAgent',
      version: '1.0.0',
      status: 'ready',
      config: {
        coreSymbols: this.config.coreSymbols,
        focusSectors: this.config.focusSectors,
        outputLanguage: this.config.outputLanguage
      },
      lastUpdate: moment().tz('Asia/Tokyo').format()
    };
  }
}

export { USStockDailyAnalysisAgent };