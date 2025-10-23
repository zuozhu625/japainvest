/**
 * 跨市场热门个股个体分析智能体 (重构版 v2.0)
 * 
 * 改进：
 * - 使用 BaseAgent 统一基类
 * - 使用 EquityDataService 统一数据服务
 * - 修复字段名不匹配问题
 * - 添加基本面和事件数据
 * - 优化热度评分计算
 * - 完整的错误处理和资源清理
 */

import BaseAgent from './base/BaseAgent.js';
import EquityDataService from '../services/equity-data.service.js';
import { 
  MARKET_CONFIG, 
  HEAT_SCORE_WEIGHTS, 
  DATA_THRESHOLDS,
  ANALYSIS_PERIODS,
  AUTHOR_POOLS
} from '../config/agent.constants.js';
import moment from 'moment-timezone';

class EquityIndividualAnalysisAgentV2 extends BaseAgent {
  constructor(options = {}) {
    super({
      ...options,
      outputLanguage: 'ja',
      authorPool: AUTHOR_POOLS.EQUITY,
      minContentLength: DATA_THRESHOLDS.MIN_REPORT_CONTENT_LENGTH
    });

    // 市场配置
    this.markets = ['US', 'JP', 'HK'];
    this.dataServices = {};
    
    // 分析配置
    this.analysisConfig = {
      lookbackDays: options.lookbackDays || ANALYSIS_PERIODS.LOOKBACK_DAYS.MEDIUM,
      hotPickMethod: options.hotPickMethod || 'score', // 'score' | 'top_turnover' | 'gap_jump'
      fundFlowLabel: '資金口径＝真のフロー（あれば）／なければ出来高偏差(20D)のProxy'
    };

    console.log('✅ EquityIndividualAnalysisAgentV2 初始化完成');
  }

  /**
   * 初始化智能体
   */
  async initialize() {
    try {
      await super.initialize();
      
      // 初始化各市场的数据服务
      for (const market of this.markets) {
        this.dataServices[market] = new EquityDataService(market);
        await this.dataServices[market].initialize();
        console.log(`✅ ${market}市场数据服务初始化完成`);
      }
      
      console.log('✅ EquityIndividualAnalysisAgentV2 完全初始化');
    } catch (error) {
      console.error('❌ EquityIndividualAnalysisAgentV2 初始化失败:', error);
      throw error;
    }
  }

  /**
   * 主分析方法
   */
  async analyze(params = {}) {
    try {
      const {
        asOfTime = moment().tz('Asia/Tokyo').toDate(),
        targetMarket = 'US',
        targetSymbol = null,
        hotPickMethod = this.analysisConfig.hotPickMethod,
        lookbackDays = this.analysisConfig.lookbackDays
      } = params;

      console.log(`🔍 开始分析 ${MARKET_CONFIG.EQUITY[targetMarket].name} 个股...`);
      console.log(`📅 分析时间: ${this.formatDate(asOfTime)}`);

      // 确保数据服务已初始化
      if (!this.dataServices[targetMarket]) {
        this.dataServices[targetMarket] = new EquityDataService(targetMarket);
        await this.dataServices[targetMarket].initialize();
      }

      // 1. 选择目标个股
      const symbol = targetSymbol || await this.selectHotStock(targetMarket, asOfTime, hotPickMethod);
      if (!symbol) {
        throw new Error('无法选择目标个股');
      }

      console.log(`🎯 目标个股: ${symbol}`);

      // 2. 收集分析数据
      const endDate = moment(asOfTime).tz('Asia/Tokyo').format('YYYY-MM-DD');
      const startDate = moment(asOfTime).subtract(lookbackDays, 'days').format('YYYY-MM-DD');
      
      const analysisData = await this.dataServices[targetMarket].collectAnalysisData(
        symbol,
        startDate,
        endDate
      );
      
      // 3. 生成AI分析报告
      const report = await this.generateAnalysisReport(targetMarket, symbol, analysisData, asOfTime);
      
      // 4. 验证报告质量
      this.validateReport(report);

      console.log('✅ 个股分析完成');
      return report;

    } catch (error) {
      console.error('❌ 个股分析失败:', error);
      
      // 返回错误报告
      return this.generateErrorReport(params.asOfTime || new Date(), error);
    } finally {
      // 清理资源
      await this.cleanup();
    }
  }

  /**
   * 选择热门个股
   */
  async selectHotStock(market, asOfTime, method = 'score') {
    try {
      console.log(`🔍 选择${MARKET_CONFIG.EQUITY[market].name}热门个股...`);
      
      const endDate = moment(asOfTime).tz('Asia/Tokyo').format('YYYY-MM-DD');
      const startDate = moment(asOfTime).subtract(ANALYSIS_PERIODS.HOT_SELECTION_DAYS, 'days').format('YYYY-MM-DD');

      const dataService = this.dataServices[market];

      // 获取候选个股
      const candidates = await dataService.getHotStockCandidates(startDate, endDate);
      
      if (candidates.length === 0) {
        console.log('⚠️ 未找到符合条件的候选个股');
        return null;
      }

      console.log(`✅ 找到 ${candidates.length} 个候选个股`);

      // 计算热度评分
      const scoredCandidates = await this.calculateHeatScores(
        candidates,
        market,
        startDate,
        endDate
      );
      
      // 根据方法选择
      let selected;
      switch (method) {
        case 'top_turnover':
          selected = scoredCandidates.sort((a, b) => (b.turnover || 0) - (a.turnover || 0))[0];
          break;
        case 'gap_jump':
          selected = scoredCandidates.sort((a, b) => (b.gapPct || 0) - (a.gapPct || 0))[0];
          break;
        case 'score':
        default:
          selected = scoredCandidates.sort((a, b) => (b.heatScore || 0) - (a.heatScore || 0))[0];
          break;
      }

      console.log(`✅ 选择个股: ${selected.symbol} (热度评分: ${selected.heatScore?.toFixed(4)})`);
      return selected.symbol;

    } catch (error) {
      console.error('❌ 选择热门个股失败:', error);
      return null;
    }
  }

  /**
   * 计算热度评分（优化版：使用批量查询）
   */
  async calculateHeatScores(candidates, market, startDate, endDate) {
    try {
      const dataService = this.dataServices[market];
      const symbols = candidates.map(c => c.symbol);
      
      // 批量获取历史数据
      const historicalDataMap = await dataService.batchGetHistoricalData(
        symbols,
        startDate,
        endDate
      );

      const weights = HEAT_SCORE_WEIGHTS.EQUITY;
      const scoredCandidates = [];
      
      for (const candidate of candidates) {
        try {
          const historicalData = historicalDataMap[candidate.symbol] || [];

          if (historicalData.length < DATA_THRESHOLDS.MIN_HISTORICAL_DAYS) {
            continue;
          }

          // 计算收益率标准差
          const returns = historicalData.map(d => d.ret1dPct || 0);
          const returnStd = this.calculateStdDev(returns);
          
          // 计算成交额标准差
          const turnovers = historicalData.map(d => d.turnover || 0);
          const turnoverStd = this.calculateStdDev(turnovers);

          // 计算跳空幅度
          const gapPct = candidate.gapPct || 0;
          const rv20 = candidate.rv20 || 0;

          // 计算热度评分
          const heatScore = 
            weights.RETURN_STD * returnStd + 
            weights.RV20 * rv20 + 
            weights.TURNOVER_STD * turnoverStd + 
            weights.GAP_PCT * Math.abs(gapPct);

          scoredCandidates.push({
            ...candidate,
            heatScore,
            returnStd,
            turnoverStd,
            gapPct,
            rv20
          });

        } catch (error) {
          console.error(`❌ 计算个股 ${candidate.symbol} 热度评分失败:`, error);
          continue;
        }
      }

      console.log(`✅ 完成 ${scoredCandidates.length} 个股票的热度评分`);
      return scoredCandidates;

    } catch (error) {
      console.error('❌ 计算热度评分失败:', error);
      return candidates;
    }
  }

  /**
   * 生成AI分析报告
   */
  async generateAnalysisReport(market, symbol, data, asOfTime) {
    try {
      const marketConfig = MARKET_CONFIG.EQUITY[market];
      const stockInfo = data.stockInfo;
      
      if (!stockInfo) {
        throw new Error('无法获取股票基本信息');
      }

      // 构建分析提示
      const prompt = this.buildAnalysisPrompt(market, symbol, data, asOfTime);
      
      console.log('🤖 生成AI分析报告...');
      
      const response = await this.llm.invoke(prompt);
      
      // 解析AI响应（使用基类的统一方法）
      let report;
      try {
        report = this.parseAIResponse(response.content);
      } catch (parseError) {
        console.log('⚠️ AI响应解析失败，生成默认报告');
        report = this.generateDefaultStockReport(data, symbol, asOfTime, market);
      }

      // 确保报告包含必需字段
      const formattedTime = this.formatDate(asOfTime);
      report = this.ensureReportFields(
        report,
        `個別銘柄レポート｜${symbol}（${market}）｜${formattedTime}`,
        `${symbol}の技術分析を実施しました。価格動向、テクニカル指標、ボラティリティ、出来高を総合的に分析し、投資判断に役立つ情報を提供しています。`
      );

      console.log('✅ AI分析報告生成完成');
      return report;

    } catch (error) {
      console.error('❌ 生成AI分析报告失败:', error);
      return this.generateDefaultStockReport(data, symbol, asOfTime, market);
    }
  }

  /**
   * 构建分析提示
   */
  buildAnalysisPrompt(market, symbol, data, asOfTime) {
    const marketConfig = MARKET_CONFIG.EQUITY[market];
    const stockInfo = data.stockInfo;
    const dailyData = data.dailyData || [];
    const technicalData = data.technicalData || [];
    const fundamentalData = data.fundamentalData;
    const eventData = data.eventData || [];
    
    const latestDaily = dailyData[dailyData.length - 1] || {};
    const latestTechnical = technicalData[technicalData.length - 1] || {};
    
    const currentPrice = latestDaily.close || 0;
    const ret1d = latestDaily.ret1dPct || 0;
    const ret7d = this.calculatePeriodReturn(dailyData, 7);
    const ret30d = this.calculatePeriodReturn(dailyData, 30);
    
    // 技术指标
    const ema20 = latestTechnical.ema20 || 0;
    const ema50 = latestTechnical.ema50 || 0;
    const ema200 = latestTechnical.ema200 || 0;
    const rsi14 = latestTechnical.rsi14 || 0;
    const macdHist = latestTechnical.macdHist || 0;
    const bbWidth = latestTechnical.bbWidth || 0;
    const atr14 = latestTechnical.atr14 || 0;
    const rv20 = latestTechnical.rv20 || 0;

    // 基本面数据
    const fundamentalInfo = fundamentalData ? `
**基本面数据:**
- PE(TTM): ${fundamentalData.peTtm || 'N/A'}
- PS(TTM): ${fundamentalData.psTtm || 'N/A'}
- PB: ${fundamentalData.pb || 'N/A'}
- EPS(TTM): ${fundamentalData.epsTtm || 'N/A'}
- Revenue(TTM): ${fundamentalData.revenueTtm || 'N/A'}
- 利润率: ${fundamentalData.profitMargin ? (fundamentalData.profitMargin * 100).toFixed(2) + '%' : 'N/A'}
- 负债率: ${fundamentalData.debtToEquity || 'N/A'}
- FCF: ${fundamentalData.fcf || 'N/A'}
` : '';

    // 事件数据
    const eventsInfo = eventData.length > 0 ? `
**近期事件:**
${eventData.slice(0, 5).map(e => `- ${this.formatDate(e.date)}: ${e.type} - ${e.headline}`).join('\n')}
` : '';

    return `你是专业的股票分析师。请基于以下数据生成一份日语个股分析报告。

**股票信息:**
- 市场: ${marketConfig.name} (${market})
- 代码: ${symbol}
- 名称: ${stockInfo.name} (${stockInfo.nameEn || 'N/A'})
- 行业: ${stockInfo.sector || 'N/A'}
- 交易所: ${stockInfo.exchange}
- 货币: ${marketConfig.currency}

**当前价格数据:**
- 当前价格: ${currentPrice} ${marketConfig.currency}
- 日涨跌幅: ${(ret1d * 100).toFixed(2)}%
- 7日涨跌幅: ${(ret7d * 100).toFixed(2)}%
- 30日涨跌幅: ${(ret30d * 100).toFixed(2)}%
- 市值: ${latestDaily.mcap || 'N/A'} ${marketConfig.currency}

**技术指标:**
- EMA20: ${ema20}
- EMA50: ${ema50}
- EMA200: ${ema200}
- RSI14: ${rsi14}
- MACD Histogram: ${macdHist}
- BB Width: ${bbWidth}
- ATR14: ${atr14}
- RV20: ${rv20}

${fundamentalInfo}

${eventsInfo}

**分析要求:**
1. 生成日语JSON格式报告
2. 包含title, summary, content, author字段
3. 分析维度：
   - 趋势分析（EMA、价格趋势）
   - 动能分析（MACD、RSI）
   - 波动分析（BB、ATR、RV）
   - 量能分析（成交量、流动性）
   - 基本面分析（估值、盈利能力）
   - 事件分析（财报、公司事件）
4. 提供风险提示
5. 内容${DATA_THRESHOLDS.RECOMMENDED_REPORT_LENGTH.MIN}-${DATA_THRESHOLDS.RECOMMENDED_REPORT_LENGTH.MAX}字

**禁止输出JSON以外的任何文字**

${this.analysisConfig.fundFlowLabel}
`;
  }

  /**
   * 生成默认股票报告
   */
  generateDefaultStockReport(data, symbol, asOfTime, market) {
    const marketConfig = MARKET_CONFIG.EQUITY[market];
    const formattedTime = this.formatDate(asOfTime);
    const author = this.getRandomAuthor();

    return this.generateDefaultReport(
      `個別銘柄レポート｜${symbol}（${market}）｜${formattedTime}`,
      `${symbol}の技術分析を実施しました。価格動向、テクニカル指標、ボラティリティ、出来高、ファンダメンタルズを総合的に分析し、投資判断に役立つ情報を提供しています。`,
      `${symbol}の個別分析レポートです。

**概要**
${symbol}の価格動向とテクニカル指標、ファンダメンタルズを分析しました。

**トレンドとモメンタム**
EMA分析、MACD、RSI指標を確認しました。

**ボラティリティとレンジ**
BB、ATR指標によるボラティリティ分析を行いました。

**出来高と流動性**
RV、VWAP指標による流動性分析を実施しました。

**ファンダメンタルズ**
基本財務データによる分析を行いました。

**イベント/カタリスト**
最近の企業イベントを確認しました。

**リスクと留意点**
- 市場ボラティリティの高さ
- 流動性リスク
- 規制リスク

本レポートは情報提供であり、投資助言ではありません。`
    );
  }

  /**
   * 计算周期收益率
   */
  calculatePeriodReturn(dailyData, days) {
    if (!dailyData || dailyData.length < days) return 0;
    
    const startPrice = dailyData[dailyData.length - days]?.close || 0;
    const endPrice = dailyData[dailyData.length - 1]?.close || 0;
    
    if (startPrice === 0) return 0;
    return (endPrice - startPrice) / startPrice;
  }

  /**
   * 计算标准差
   */
  calculateStdDev(values) {
    if (!values || values.length === 0) return 0;
    
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  /**
   * 资源清理
   */
  async cleanup() {
    try {
      for (const [market, service] of Object.entries(this.dataServices)) {
        if (service) {
          await service.disconnect();
          console.log(`✅ ${market}市场数据服务已断开`);
        }
      }
      await super.cleanup();
    } catch (error) {
      console.error('❌ 资源清理失败:', error);
    }
  }

  /**
   * 获取智能体状态
   */
  getStatus() {
    return {
      ...super.getStatus(),
      markets: this.markets,
      dataServices: Object.keys(this.dataServices),
      analysisConfig: this.analysisConfig
    };
  }
}

export default EquityIndividualAnalysisAgentV2;

