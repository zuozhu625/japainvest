/**
 * 港股市场每日行情分析智能体
 * 使用 DeepSeek 大语言模型进行专业的港股市场分析
 * 
 * 功能特点：
 * - 完全基于结构化数据（PostgreSQL + Redis）
 * - 禁止外部网络查询
 * - 输出日语报告，HKT时区
 * - 专业、克制、数据驱动的分析风格
 */

import { ChatOpenAI } from '@langchain/openai';
import HKStockService from '../services/hk-stock.service.js';
import { LangChainConfig } from '../config/langchain.config.js';
import moment from 'moment-timezone';

class HKStockDailyAnalysisAgent {
  constructor(options = {}) {
    // 初始化 LangChain 配置
    this.langchainConfig = new LangChainConfig();
    const deepseekConfig = this.langchainConfig.getConfig().deepseek;
    
    // 初始化配置
    this.config = {
      // 核心股票
      coreSymbols: options.coreSymbols || ["0700.HK", "9988.HK", "3690.HK", "1810.HK", "1211.HK", "2382.HK", "1024.HK", "9618.HK", "2018.HK", "2269.HK"], // 腾讯、阿里、美团、小米、比亚迪、舜宇光学、快手、京东、AAC、药明生物
      
      // 分析参数
      focusSectors: options.focusSectors || 10,
      topNGainers: options.topNGainers || 10,
      topNLosers: options.topNLosers || 10,
      minMcapHkd: options.minMcapHkd || 10000000000, // 100亿港元
      minTurnoverHkd: options.minTurnoverHkd || 100000000, // 1亿港元
      
      // 输出配置
      outputLanguage: "ja",
      dateFormat: "YYYY年M月D日（ddd）HKT",
      fundFlowLabel: "资金流口径＝南向/北向资金净流数据，无则使用成交量偏离度代理",
      
      // DeepSeek 配置
      deepseekConfig: deepseekConfig
    };

    // 初始化服务
    this.stockService = new HKStockService(this.config);
    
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

    console.log('✅ HKStockDailyAnalysisAgent 初始化完成');
  }

  /**
   * 初始化智能体
   * @returns {Promise<void>}
   */
  async initialize() {
    try {
      console.log('🔧 初始化港股智能体...');
      
      // 初始化港股服务
      await this.stockService.initialize();
      console.log('✅ 港股服务初始化完成');
      
      // 验证AI模型连接
      await this.validateAIConnection();
      console.log('✅ AI模型连接验证完成');
      
      console.log('✅ 港股智能体初始化完成');
    } catch (error) {
      console.error('❌ 港股智能体初始化失败:', error);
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
   * 执行每日港股市场分析
   * @param {string} asOfDate - 分析日期 (YYYY-MM-DD)
   * @returns {Object} 分析结果
   */
  async performDailyAnalysis(asOfDate) {
    try {
      console.log(`🚀 开始执行港股每日分析 - 日期: ${asOfDate}`);
      
      // 1. 确保服务连接
      if (!this.stockService.isConnected) {
        await this.stockService.initialize();
      }
      console.log('✅ 港股服务连接确认完成');

      // 2. 执行数据分析
      const analysisData = await this.stockService.generateDailyAnalysis(asOfDate);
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
      console.error('❌ 港股每日分析执行失败:', error);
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
        const formattedDate = moment(asOfDate).tz('Asia/Hong_Kong').format(this.config.dateFormat);
        aiAnalysis = {
          title: `${formattedDate} 香港株式市場日次分析レポート`,
          summary: '本日の香港株式市場の動向を総合的に分析しました。',
          content: `${formattedDate}の香港株式市場分析：\n\n市場概況：\n${JSON.stringify(analysisData.market || {}, null, 2)}\n\n主要銘柄：\n${JSON.stringify(analysisData.stocks || {}, null, 2)}\n\nセクター分析：\n${JSON.stringify(analysisData.sectors || {}, null, 2)}`,
          author: 'DeepSeek AI 香港株式分析エージェント'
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
    const formattedDate = moment(asOfDate).tz('Asia/Hong_Kong').format(this.config.dateFormat);
    
    return `
作为专业的港股市场分析师，请基于以下数据对${formattedDate}的港股市场进行全面分析：

## 市场指数数据
恒生指数(HSI): ${data.market?.indices?.hsi || 'N/A'}
国企指数(HSCEI): ${data.market?.indices?.hscei || 'N/A'}
科技指数(HSTECH): ${data.market?.indices?.hstech || 'N/A'}
总成交额: ${this.formatHKD(data.market?.indices?.total_turnover_hkd)}
上涨家数: ${data.market?.breadth?.advancers || 'N/A'}
下跌家数: ${data.market?.breadth?.decliners || 'N/A'}
52周新高: ${data.market?.breadth?.new_high_52w || 'N/A'}
52周新低: ${data.market?.breadth?.new_low_52w || 'N/A'}

## 核心股票数据  
${this.formatCoreStocksData(data.stocks?.core || [])}

## 行业板块数据
${this.formatSectorData(data.sectors || [])}

## 涨跌榜数据
涨幅榜前10: ${this.formatRankingData(data.stocks?.all?.slice(0, 10) || [])}
跌幅榜前10: ${this.formatRankingData(data.stocks?.all?.slice(-10).reverse() || [])}

## 资金流数据
${this.formatFlowData(data.flows?.southNorth || {})}

请按照以下要求进行分析：

1. **整体市场分析**: 分析HSI、HSCEI、HSTECH三大指数，提取成交额、市场广度、52周高低点
2. **核心股票分析**: 针对核心标杆股分析价格走势、成交量、市值变化
3. **行业板块分析**: 分析主要行业板块表现，计算加权收益、等权收益、成交量
4. **资金流动分析**: 优先引用南向/北向资金流数据，无数据时用成交量偏离度代理
5. **风险观察**: 列出3-6条风险点，如政策风险、汇率风险、流动性风险等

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
   * 格式化核心股票数据
   */
  formatCoreStocksData(coreStocksData) {
    if (!coreStocksData || coreStocksData.length === 0) {
      return '核心股票数据不可用';
    }

    return coreStocksData.map(stock => {
      return `- ${stock.ticker} ${stock.name}: ${stock.close_hkd}港元 (${this.formatPercentage(stock.ret_1d_pct)}) 成交额:${this.formatHKD(stock.turnover_hkd)} 市值:${this.formatHKD(stock.mcap_hkd)}`;
    }).join('\n');
  }

  /**
   * 格式化行业数据
   */
  formatSectorData(sectorData) {
    if (!sectorData || sectorData.length === 0) {
      return '行业板块数据不可用';
    }

    return sectorData.map(sector => {
      return `- ${sector.sector_name}: 加权收益${this.formatPercentage(sector.ret_1d_capw)} 等权收益${this.formatPercentage(sector.ret_1d_eqw)} 成交额:${this.formatHKD(sector.turnover_hkd)}`;
    }).join('\n');
  }

  /**
   * 格式化排行榜数据
   */
  formatRankingData(rankingData) {
    if (!rankingData || rankingData.length === 0) {
      return '排行榜数据不可用';
    }

    return rankingData.map((stock, index) => {
      return `${index + 1}. ${stock.ticker} ${stock.name}: ${this.formatPercentage(stock.ret_1d_pct)} (${stock.close_hkd}港元)`;
    }).join('\n');
  }

  /**
   * 格式化资金流数据
   */
  formatFlowData(flowData) {
    if (!flowData || Object.keys(flowData).length === 0) {
      return '资金流数据不可用';
    }

    return `南向资金: ${this.formatHKD(flowData.southbound_net_hkd || 0)}, 北向资金: ${this.formatCNY(flowData.northbound_net_cny || 0)}`;
  }

  /**
   * 格式化港币金额
   */
  formatHKD(amount) {
    if (!amount) return '0港元';
    
    if (amount >= 1000000000000) {
      return `${(amount / 1000000000000).toFixed(1)}万亿港元`;
    } else if (amount >= 100000000) {
      return `${(amount / 100000000).toFixed(1)}亿港元`;
    } else if (amount >= 10000) {
      return `${(amount / 10000).toFixed(1)}万港元`;
    } else {
      return `${amount.toLocaleString()}港元`;
    }
  }

  /**
   * 格式化人民币金额
   */
  formatCNY(amount) {
    if (!amount) return '0元';
    
    if (amount >= 1000000000000) {
      return `${(amount / 1000000000000).toFixed(1)}万亿元`;
    } else if (amount >= 100000000) {
      return `${(amount / 100000000).toFixed(1)}亿元`;
    } else if (amount >= 10000) {
      return `${(amount / 10000).toFixed(1)}万元`;
    } else {
      return `${amount.toLocaleString()}元`;
    }
  }

  /**
   * 格式化百分比
   */
  formatPercentage(value) {
    if (value === null || value === undefined) return 'N/A';
    return `${(value * 100).toFixed(2)}%`;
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
      const formattedDate = moment(asOfDate).tz('Asia/Hong_Kong').format(this.config.dateFormat);
      
      const aiInsights = enhancedAnalysis.aiInsights || {};
      const report = {
        title: aiInsights.title || `${formattedDate} 香港株式市場日次分析レポート`,
        summary: aiInsights.summary || '本日の香港株式市場の動向を総合的に分析',
        content: aiInsights.content || `${formattedDate}の香港株式市場分析レポート\n\n市場概況、主要銘柄、セクター分析を含む詳細な分析内容です。`,
        author: aiInsights.author || 'DeepSeek AI 香港株式分析エージェント',
        timestamp: moment().tz('Asia/Hong_Kong').format(),
        asOfDate: asOfDate,
        metadata: {
          coreSymbols: this.config.coreSymbols,
          analysisParams: {
            focusSectors: this.config.focusSectors,
            topNGainers: this.config.topNGainers,
            topNLosers: this.config.topNLosers,
            minMcapHkd: this.config.minMcapHkd,
            minTurnoverHkd: this.config.minTurnoverHkd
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
      name: 'HKStockDailyAnalysisAgent',
      version: '1.0.0',
      status: 'ready',
      config: {
        coreSymbols: this.config.coreSymbols,
        focusSectors: this.config.focusSectors,
        outputLanguage: this.config.outputLanguage
      },
      lastUpdate: moment().tz('Asia/Hong_Kong').format()
    };
  }
}

export { HKStockDailyAnalysisAgent };
