/**
 * 日本股市每日行情分析智能体
 * 使用 DeepSeek 大语言模型进行专业的日本股市分析
 * 
 * 功能特点：
 * - 完全基于结构化数据（PostgreSQL + Redis）
 * - 禁止外部网络查询
 * - 输出日语报告，JST时区
 * - 专业、克制、数据驱动的分析风格
 */

import { ChatOpenAI } from '@langchain/openai';
import { JPStockService } from '../services/jp-stock.service.js';
import { LangChainConfig } from '../config/langchain.config.js';
import moment from 'moment-timezone';

class JPStockDailyAnalysisAgent {
  constructor(options = {}) {
    // 初始化 LangChain 配置
    this.langchainConfig = new LangChainConfig();
    const deepseekConfig = this.langchainConfig.getConfig().deepseek;
    
    // 初始化配置
    this.config = {
      // 核心股票
      coreSymbols: options.coreSymbols || ["7203", "8035", "9984", "6758", "9432", "6861", "4063"],
      
      // 分析参数
      focusSectors: options.focusSectors || 10,
      topNGainers: options.topNGainers || 10,
      topNLosers: options.topNLosers || 10,
      minMcapJpy: options.minMcapJpy || 100000000000, // 1000亿日元
      minTurnoverJpy: options.minTurnoverJpy || 1000000000, // 10亿日元
      
      // 输出配置
      outputLanguage: "ja",
      dateFormat: "YYYY年M月D日（ddd）JST",
      fundFlowLabel: "资金流口径＝投資部門別データ（个人/机构/外资），无则使用成交量偏离度代理",
      
      // DeepSeek 配置
      deepseekConfig: deepseekConfig
    };

    // 初始化服务
    this.stockService = new JPStockService(this.config);
    
    // 初始化 DeepSeek LLM
    this.llm = new ChatOpenAI({
      openAIApiKey: deepseekConfig.apiKey,
      modelName: deepseekConfig.model,
      configuration: {
        baseURL: deepseekConfig.baseURL
      },
      temperature: 0.1,
      maxTokens: 4000,
    });

    console.log(`✅ 日本股市每日分析智能体初始化完成`);
    console.log(`📊 使用模型: ${deepseekConfig.model}`);
    console.log(`🎯 核心股票: ${this.config.coreSymbols.join(', ')}`);
  }

  /**
   * 初始化智能体
   */
  async initialize() {
    try {
      console.log('🚀 正在初始化日本股市数据库连接...');
      await this.stockService.initialize();
      console.log('✅ 日本股市智能体初始化完成');
      return true;
    } catch (error) {
      console.error('❌ 日本股市智能体初始化失败:', error);
      throw error;
    }
  }

  /**
   * 执行每日分析
   */
  async performDailyAnalysis(asOfDate = null) {
    try {
      // 如果没有指定日期，使用当前日期
      if (!asOfDate) {
        asOfDate = moment().tz('Asia/Tokyo').format('YYYY-MM-DD');
      }

      console.log(`📈 开始执行日本股市每日分析: ${asOfDate}`);

      // 初始化数据库连接
      await this.stockService.initializeConnections();

      // 获取市场数据和分析
      const analysisData = await this.stockService.performDailyAnalysis(asOfDate);

      // 生成AI分析报告
      const aiReport = await this.generateAIReport(analysisData);

      console.log('✅ 日本股市每日分析完成');
      return aiReport;

    } catch (error) {
      console.error('❌ 日本股市每日分析失败:', error);
      throw error;
    }
  }

  /**
   * 生成AI分析报告
   */
  async generateAIReport(analysisData) {
    try {
      const prompt = this.buildAnalysisPrompt(analysisData);
      
      console.log('🤖 正在生成AI分析报告...');
      const response = await this.llm.invoke(prompt);
      
      // 解析JSON响应
      let reportData;
      try {
        reportData = JSON.parse(response.content);
      } catch (parseError) {
        console.error('❌ AI响应解析失败，使用备用格式');
        reportData = {
          title: `日本股市每日分析 - ${analysisData.date}`,
          summary: response.content.substring(0, 200) + '...',
          content: response.content,
          author: 'DeepSeek AI 日本股市分析智能体'
        };
      }

      return {
        ...reportData,
        metadata: {
          analysisDate: analysisData.date,
          generatedAt: new Date().toISOString(),
          model: this.config.deepseekConfig.model,
          dataSource: 'internal_database',
          language: 'ja'
        },
        rawData: analysisData
      };

    } catch (error) {
      console.error('❌ AI报告生成失败:', error);
      throw error;
    }
  }

  /**
   * 构建分析提示词
   */
  buildAnalysisPrompt(analysisData) {
    const formattedDate = moment(analysisData.date).tz('Asia/Tokyo').format(this.config.dateFormat);
    
    return `あなたは日本株式市場の専門アナリストです。DeepSeekモデルを使用して、${formattedDate}の日本市場の包括的な分析を行ってください。

**重要な制約:**
- インターネット検索は禁止されています
- データソースは内部データベースとキャッシュのみ使用
- 出力は日本語のJSONフォーマット: title, summary, content, author

**分析対象データ:**

**大盤指数:**
- 日経225: ${analysisData.market.indices.details.nikkei225?.value || 'N/A'}
- TOPIX: ${analysisData.market.indices.details.topix?.value || 'N/A'}  
- マザーズ: ${analysisData.market.indices.details.mothers?.value || 'N/A'}
- 総売買代金: ${this.formatJPY(analysisData.market.indices.details.turnover)}
- 値上がり銘柄数: ${analysisData.market.indices.details.breadth.advancers || 'N/A'}
- 値下がり銘柄数: ${analysisData.market.indices.details.breadth.decliners || 'N/A'}
- 52週高値更新: ${analysisData.market.indices.details.extremes.newHigh52w || 'N/A'}銘柄
- 52週安値更新: ${analysisData.market.indices.details.extremes.newLow52w || 'N/A'}銘柄

**核心株式 (${this.config.coreSymbols.join(', ')}):**
${this.formatCoreStocksData(analysisData.stocks.core)}

**業界セクター (JPX33上位${this.config.focusSectors}セクター):**
${this.formatSectorData(analysisData.market.sectors)}

**値上がりランキング (上位${this.config.topNGainers}銘柄):**
${this.formatRankingData(analysisData.stocks.gainers)}

**値下がりランキング (上位${this.config.topNLosers}銘柄):**
${this.formatRankingData(analysisData.stocks.losers)}

**資金フロー:**
${this.config.fundFlowLabel}
${this.formatFlowData(analysisData.market.flow)}

**分析要求:**
1. **大盤**: 日経225、TOPIX、成長株指数のパフォーマンスと売買代金
2. **核心株式**: 技術指標とトレンド方向（各銘柄2-3文）
3. **業界セクター**: JPX33業界の加重/等加重リターンと資金選好、上位10ホット
4. **値上がり・値下がりランキング**: 上位10銘柄
5. **資金フロー**: 投資家カテゴリー別純売買額を優先、なければFlow Proxy（売買代金乖離度）使用
6. **リスク観察**: 決算期ボラティリティ、為替影響、流動性変化

**出力フォーマット:**
\`\`\`json
{
  "title": "日本株式市場日次分析 - ${formattedDate}",
  "summary": "当日の市場概況を3-4文で要約",
  "content": "詳細な分析内容（マークダウン形式、1500-2000文字）",
  "author": "DeepSeek AI 日本株式市場分析エージェント"
}
\`\`\`

専門的で抑制的、データ駆動型の分析スタイルで、投資判断に有用な洞察を提供してください。`;
  }

  /**
   * 格式化核心股票数据
   */
  formatCoreStocksData(coreStocksData) {
    if (!coreStocksData.stocks || coreStocksData.stocks.length === 0) {
      return '核心株式データは利用できません';
    }

    return coreStocksData.stocks.map(stock => {
      return `- ${stock.code} ${stock.name}: ${stock.price}円 (${this.formatPercentage(stock.return)}) 売買代金:${this.formatJPY(stock.turnover)} 時価総額:${this.formatJPY(stock.mcap)} トレンド:${stock.trend.description}`;
    }).join('\n');
  }

  /**
   * 格式化行业数据
   */
  formatSectorData(sectorData) {
    if (!sectorData.topSectors || sectorData.topSectors.length === 0) {
      return '業界セクターデータは利用できません';
    }

    return sectorData.topSectors.map(sector => {
      return `- ${sector.sector_name}: 加重リターン${this.formatPercentage(sector.ret_1d_capw)} 等加重リターン${this.formatPercentage(sector.ret_1d_eqw)} 売買代金:${this.formatJPY(sector.turnover_jpy)}`;
    }).join('\n');
  }

  /**
   * 格式化排行榜数据
   */
  formatRankingData(rankingData) {
    if (!rankingData || rankingData.length === 0) {
      return 'ランキングデータは利用できません';
    }

    return rankingData.map((stock, index) => {
      return `${index + 1}. ${stock.code} ${stock.name}: ${this.formatPercentage(stock.ret_1d_pct)} (${stock.close_jpy}円)`;
    }).join('\n');
  }

  /**
   * 格式化资金流数据
   */
  formatFlowData(flowData) {
    if (!flowData.details || Object.keys(flowData.details).length === 0) {
      return flowData.summary;
    }

    const details = Object.entries(flowData.details).map(([category, amount]) => {
      return `${category}: ${this.formatJPY(amount)}`;
    }).join(', ');

    return `${flowData.summary}\n詳細: ${details}`;
  }

  /**
   * 格式化日元金额
   */
  formatJPY(amount) {
    if (!amount) return '0円';
    
    if (amount >= 1000000000000) {
      return `${(amount / 1000000000000).toFixed(1)}兆円`;
    } else if (amount >= 100000000) {
      return `${(amount / 100000000).toFixed(1)}億円`;
    } else if (amount >= 10000) {
      return `${(amount / 10000).toFixed(1)}万円`;
    } else {
      return `${amount.toLocaleString()}円`;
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
   * 获取智能体状态
   */
  async getStatus() {
    try {
      const serviceHealth = await this.stockService.getHealthStatus();
      
      return {
        agent: 'JPStockDailyAnalysisAgent',
        status: 'active',
        model: this.config.deepseekConfig.model,
        lastUpdate: new Date().toISOString(),
        config: {
          coreSymbols: this.config.coreSymbols,
          focusSectors: this.config.focusSectors,
          minMcapJpy: this.config.minMcapJpy,
          minTurnoverJpy: this.config.minTurnoverJpy
        },
        service: serviceHealth
      };
    } catch (error) {
      return {
        agent: 'JPStockDailyAnalysisAgent',
        status: 'error',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    try {
      console.log('🧹 正在清理日本股市智能体资源...');
      await this.stockService.disconnect();
      console.log('✅ 日本股市智能体资源清理完成');
    } catch (error) {
      console.error('❌ 清理资源时发生错误:', error);
    }
  }
}

export { JPStockDailyAnalysisAgent };