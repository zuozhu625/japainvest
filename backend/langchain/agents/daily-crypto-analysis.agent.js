/**
 * 每日数字货币行情分析智能体
 * 使用 DeepSeek 大语言模型进行专业的数字货币市场分析
 * 
 * 功能特点：
 * - 完全基于结构化数据（PostgreSQL + Redis）
 * - 禁止外部网络查询
 * - 输出日语报告，JST时区
 * - 专业、克制、数据驱动的分析风格
 */

import { ChatOpenAI } from '@langchain/openai';
import DatabaseService from '../services/database.service.js';
import CryptoAnalysisService from '../services/crypto-analysis.service.js';
import ReportGeneratorService from '../services/report-generator.service.js';
import { LangChainConfig } from '../config/langchain.config.js';

class DailyCryptoAnalysisAgent {
  constructor(options = {}) {
    // 初始化 LangChain 配置
    this.langchainConfig = new LangChainConfig();
    const deepseekConfig = this.langchainConfig.getConfig().deepseek;
    
    // 初始化配置
    this.config = {
      // 核心币种
      coreSymbols: options.coreSymbols || ["BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "AVAX", "TON", "DOGE"],
      
      // 分析参数
      focusSectors: options.focusSectors || 10,
      topNGainers: options.topNGainers || 10,
      topNLosers: options.topNLosers || 10,
      minMcapUsd: options.minMcapUsd || 50000000,
      minVolumeUsd: options.minVolumeUsd || 2000000,
      
      // 输出配置
      outputLanguage: "ja",
      dateFormat: "YYYY年M月D日（ddd）JST",
      fundFlowMethodLabel: "Flow Proxy（当日出来高 / 7日平均 − 1）",
      
      // DeepSeek 配置
      deepseekConfig: deepseekConfig
    };

    // 初始化服务
    this.databaseService = new DatabaseService();
    this.analysisService = new CryptoAnalysisService(this.databaseService, this.config);
    this.reportGenerator = new ReportGeneratorService();
    
    // 初始化 DeepSeek LLM
    this.llm = this.langchainConfig.getModel('analysis');

    console.log('✅ 每日数字货币行情分析智能体初始化完成');
  }

  /**
   * 初始化智能体（异步初始化）
   * @returns {Promise<void>}
   */
  async initialize() {
    try {
      console.log('🔧 初始化数字货币智能体...');
      
      // 初始化数据库服务
      await this.databaseService.initialize();
      console.log('✅ 数据库服务初始化完成');
      
      console.log('✅ 数字货币智能体初始化完成');
    } catch (error) {
      console.error('❌ 数字货币智能体初始化失败:', error);
      throw error;
    }
  }

  /**
   * 执行每日分析
   * @param {string} asOfDate - 分析日期 (YYYY-MM-DD)
   * @param {Object} customParams - 自定义参数
   * @returns {Object} 分析报告
   */
  async performDailyAnalysis(asOfDate, customParams = {}) {
    try {
      console.log(`🚀 开始执行每日分析 - 日期: ${asOfDate}`);
      
      // 合并自定义参数
      const analysisConfig = { ...this.config, ...customParams };
      
      // Step 1: 数据库连接已在initialize中建立
      console.log('✅ 使用已建立的数据库连接');

      // Step 2: 执行数据分析
      console.log('📊 开始数据分析...');
      const analysisResults = await this.analysisService.performDailyAnalysis(asOfDate);
      
      // Step 3: 使用 DeepSeek 进行智能分析增强
      console.log('🤖 开始 DeepSeek 智能分析增强...');
      const enhancedAnalysis = await this.enhanceAnalysisWithAI(analysisResults, asOfDate);
      
      // Step 4: 生成日语报告
      console.log('📝 生成日语报告...');
      const report = this.reportGenerator.generateReport(enhancedAnalysis);
      
      // Step 5: 验证报告质量
      const isValid = this.reportGenerator.validateReport(report);
      if (!isValid) {
        throw new Error('报告验证失败');
      }

      // Step 6: 生成报告统计
      const stats = this.reportGenerator.generateReportStats(report);
      
      console.log('✅ 每日分析完成');
      console.log(`📈 报告统计: 标题${stats.titleLength}字符, 摘要${stats.summaryLength}字符, 正文${stats.contentLength}字符`);
      
      return {
        success: true,
        report,
        stats,
        analysisDate: asOfDate,
        generatedAt: new Date().toISOString()
      };

    } catch (error) {
      console.error('❌ 每日分析执行失败:', error);
      
      // 生成错误报告
      const errorReport = await this.generateErrorReport(asOfDate, error);
      
      return {
        success: false,
        error: error.message,
        report: errorReport,
        analysisDate: asOfDate,
        generatedAt: new Date().toISOString()
      };
    } finally {
      // 清理资源
      await this.databaseService.disconnect();
      console.log('🔌 数据库连接已断开');
    }
  }

  /**
   * 使用 DeepSeek 进行智能分析增强
   * @param {Object} analysisResults - 基础分析结果
   * @param {string} asOfDate - 分析日期
   * @returns {Object} 增强后的分析结果
   */
  async enhanceAnalysisWithAI(analysisResults, asOfDate) {
    try {
      // 构建分析提示词
      const analysisPrompt = this.buildAnalysisPrompt(analysisResults, asOfDate);
      
      // 调用 DeepSeek 进行分析
      const aiResponse = await this.llm.invoke([
        {
          role: "system",
          content: this.getSystemPrompt()
        },
        {
          role: "user", 
          content: analysisPrompt
        }
      ]);

      // 解析 AI 响应 - 修复messageLike错误
      let aiContent = '';
      if (typeof aiResponse === 'string') {
        aiContent = aiResponse;
      } else if (aiResponse && aiResponse.content) {
        // 处理 LangChain Message 对象
        aiContent = typeof aiResponse.content === 'string' 
          ? aiResponse.content 
          : String(aiResponse.content);
      } else if (aiResponse && typeof aiResponse === 'object') {
        // 其他对象格式
        aiContent = JSON.stringify(aiResponse);
      }
      
      // 解析 AI 响应
      const aiInsights = this.parseAIResponse(aiContent);
      
      // 将 AI 洞察整合到分析结果中
      return this.integrateAIInsights(analysisResults, aiInsights);

    } catch (error) {
      console.warn('⚠️ AI 分析增强失败，使用基础分析结果:', error.message);
      return analysisResults;
    }
  }

  /**
   * 构建分析提示词
   * @param {Object} analysisResults - 分析结果
   * @param {string} asOfDate - 分析日期
   * @returns {string} 分析提示词
   */
  buildAnalysisPrompt(analysisResults, asOfDate) {
    const { marketAnalysis, coreAssetsAnalysis, sectorAnalysis, 
            rankingAnalysis, fundFlowAnalysis, riskAnalysis } = analysisResults;

    return `
请基于以下数据进行专业的数字货币市场分析，输出日语分析洞察：

分析日期: ${asOfDate}

市场概况:
- 总市值: ${marketAnalysis.details?.totalMarketCap || 'N/A'}
- 24h成交量: ${marketAnalysis.details?.totalVolume || 'N/A'}
- BTC支配度: ${marketAnalysis.details?.btcDominance || 'N/A'}
- 涨跌比例: ${marketAnalysis.details?.breadthAdvPct || 'N/A'}

核心资产表现:
${coreAssetsAnalysis.assets?.map(asset => 
  `- ${asset.symbol}: ${asset.change1d} (${asset.price})`
).join('\n') || '数据不足'}

热门板块 (Top 5):
${sectorAnalysis.sectors?.slice(0, 5).map(sector => 
  `- ${sector.name}: 加权${sector.retCapW}, 等权${sector.retEqW}`
).join('\n') || '数据不足'}

资金流向:
${fundFlowAnalysis.summary || '数据不足'}

请提供以下分析洞察（日语）：
1. 市场趋势判断（1-2句）
2. 核心资产技术分析要点（2-3句）
3. 板块轮动特征（1-2句）
4. 资金流向解读（1-2句）
5. 主要风险提示（2-3句）

要求：
- 严格基于提供的数据
- 使用专业、克制的日语表达
- 不提供投资建议
- 每个洞察都要有数据支撑
`;
  }

  /**
   * 获取系统提示词
   * @returns {string} 系统提示词
   */
  getSystemPrompt() {
    return `
你是一名专业的数字货币市场分析师，使用 DeepSeek 大语言模型进行分析。

核心原则：
1. 完全基于提供的结构化数据进行分析
2. 禁止使用任何外部信息或网络查询
3. 输出语言：日语
4. 时区：JST
5. 风格：专业、克制、数据驱动
6. 严禁提供投资建议或价格预测

分析方法：
- 采用自上而下的分析框架
- 关注市场规模、活跃度、广度指标
- 分析核心资产的趋势、动能、波动、量能
- 评估板块轮动和资金流向
- 识别潜在风险点

输出要求：
- 每个结论都要有具体数据支撑
- 使用准确的金融术语
- 保持客观中性的分析立场
- 避免主观判断和情绪化表达
`;
  }

  /**
   * 解析 AI 响应
   * @param {string} aiContent - AI 响应内容
   * @returns {Object} 解析后的洞察
   */
  parseAIResponse(aiContent) {
    try {
      // 简单的文本解析，提取关键洞察
      const insights = {
        marketTrend: '',
        technicalAnalysis: '',
        sectorRotation: '',
        fundFlow: '',
        riskAlerts: []
      };

      const lines = aiContent.split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        if (line.includes('市場趋势') || line.includes('トレンド')) {
          insights.marketTrend = line.replace(/^\d+\.\s*/, '').trim();
        } else if (line.includes('技術分析') || line.includes('テクニカル')) {
          insights.technicalAnalysis = line.replace(/^\d+\.\s*/, '').trim();
        } else if (line.includes('板块') || line.includes('セクター')) {
          insights.sectorRotation = line.replace(/^\d+\.\s*/, '').trim();
        } else if (line.includes('資金') || line.includes('フロー')) {
          insights.fundFlow = line.replace(/^\d+\.\s*/, '').trim();
        } else if (line.includes('風險') || line.includes('リスク')) {
          insights.riskAlerts.push(line.replace(/^\d+\.\s*/, '').trim());
        }
      }

      return insights;

    } catch (error) {
      console.warn('⚠️ AI 响应解析失败:', error.message);
      return {
        marketTrend: '',
        technicalAnalysis: '',
        sectorRotation: '',
        fundFlow: '',
        riskAlerts: []
      };
    }
  }

  /**
   * 整合 AI 洞察到分析结果
   * @param {Object} analysisResults - 原始分析结果
   * @param {Object} aiInsights - AI 洞察
   * @returns {Object} 增强后的分析结果
   */
  integrateAIInsights(analysisResults, aiInsights) {
    // 增强市场分析
    if (aiInsights.marketTrend) {
      analysisResults.marketAnalysis.aiInsight = aiInsights.marketTrend;
    }

    // 增强核心资产分析
    if (aiInsights.technicalAnalysis) {
      analysisResults.coreAssetsAnalysis.aiInsight = aiInsights.technicalAnalysis;
    }

    // 增强板块分析
    if (aiInsights.sectorRotation) {
      analysisResults.sectorAnalysis.aiInsight = aiInsights.sectorRotation;
    }

    // 增强资金流向分析
    if (aiInsights.fundFlow) {
      analysisResults.fundFlowAnalysis.aiInsight = aiInsights.fundFlow;
    }

    // 增强风险分析
    if (aiInsights.riskAlerts.length > 0) {
      analysisResults.riskAnalysis.aiAlerts = aiInsights.riskAlerts;
    }

    return analysisResults;
  }

  /**
   * 生成错误报告
   * @param {string} asOfDate - 分析日期
   * @param {Error} error - 错误对象
   * @returns {Object} 错误报告
   */
  async generateErrorReport(asOfDate, error) {
    const formattedDate = this.reportGenerator.formatJapaneseDate(asOfDate);
    const author = this.reportGenerator.getRandomAuthor();

    return {
      title: `暗号資産デイリー｜${formattedDate}：システムエラーにより分析中断`,
      summary: `${formattedDate}の暗号資産市場分析において、システムエラーが発生しました。データ取得または分析処理に問題が生じており、正常な分析結果を提供できません。技術チームが問題の解決に取り組んでおります。`,
      content: `## システムエラー報告\n\n${formattedDate}の暗号資産市場分析を実行中に以下のエラーが発生しました：\n\n**エラー詳細**: ${error.message}\n\n**発生時刻**: ${new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}\n\n**対応状況**: 技術チームがシステムの復旧作業を行っております。正常な分析結果は次回の更新時に提供予定です。\n\n---\n\n本レポートは情報提供であり、投資助言ではありません。`,
      author
    };
  }

  /**
   * 获取智能体状态
   * @returns {Object} 智能体状态信息
   */
  getAgentStatus() {
    return {
      name: 'Daily Cryptocurrency Market Analysis Agent',
      version: '1.0.0',
      model: this.config.deepseekConfig.model,
      language: this.config.outputLanguage,
      coreSymbols: this.config.coreSymbols,
      lastInitialized: new Date().toISOString(),
      services: {
        database: 'DatabaseService',
        analysis: 'CryptoAnalysisService', 
        reporting: 'ReportGeneratorService',
        llm: 'DeepSeek ChatOpenAI'
      }
    };
  }

  /**
   * 健康检查
   * @returns {Object} 健康状态
   */
  async healthCheck() {
    try {
      // 检查数据库连接
      await this.databaseService.initialize();
      const dbHealth = await this.databaseService.checkDataIntegrity(new Date().toISOString().split('T')[0]);
      await this.databaseService.disconnect();

      // 检查 LLM 连接
      const llmHealth = await this.testLLMConnection();

      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        checks: {
          database: dbHealth.marketData && dbHealth.coreAssets ? 'healthy' : 'warning',
          llm: llmHealth ? 'healthy' : 'error',
          services: 'healthy'
        }
      };

    } catch (error) {
      return {
        status: 'error',
        timestamp: new Date().toISOString(),
        error: error.message,
        checks: {
          database: 'error',
          llm: 'unknown',
          services: 'error'
        }
      };
    }
  }

  /**
   * 测试 LLM 连接
   * @returns {boolean} 连接状态
   */
  async testLLMConnection() {
    try {
      const response = await this.llm.invoke("テスト");
      return !!response.content;
    } catch (error) {
      console.warn('⚠️ LLM 连接测试失败:', error.message);
      return false;
    }
  }
}

export default DailyCryptoAnalysisAgent;