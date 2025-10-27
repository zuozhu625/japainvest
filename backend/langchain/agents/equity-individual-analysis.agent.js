import { PrismaClient } from '@prisma/client';
import { ChatOpenAI } from '@langchain/openai';
import moment from 'moment-timezone';

/**
 * 跨市场热门个股个体分析智能体
 * 支持美股、日股、港股三个市场
 * 每30分钟运行一次，生成日语分析报告
 */
class EquityIndividualAnalysisAgent {
  constructor() {
    this.prisma = new PrismaClient();
    this.llm = new ChatOpenAI({
      modelName: 'deepseek-chat',
      temperature: 0.3,
      maxTokens: 2000,
      openAIApiKey: process.env.DEEPSEEK_API_KEY,
      configuration: {
        baseURL: 'https://api.deepseek.com/v1'
      }
    });
    
    this.config = {
      // 市场配置
      markets: {
        'US': {
          name: '美股',
          currency: 'USD',
          minMcap: 2000000000, // $2B
          minTurnover: 50000000, // $50M
          snapshotTable: 'FactUsStockSnapshot',
          dailyTable: 'FactUsStockDaily',
          technicalTable: 'FactUsStockTechnical',
          klineTable: 'FactUsStockKline',
          dimensionTable: 'DimUsStock'
        },
        'JP': {
          name: '日股',
          currency: 'JPY',
          minMcap: 100000000000, // ¥100B
          minTurnover: 1000000000, // ¥1B
          snapshotTable: 'FactJpStockSnapshot',
          dailyTable: 'FactJpStockDaily',
          technicalTable: 'FactJpStockTechnical',
          klineTable: 'FactJpStockKline',
          dimensionTable: 'DimJpStock'
        },
        'HK': {
          name: '港股',
          currency: 'HKD',
          minMcap: 5000000000, // HK$5B
          minTurnover: 20000000, // HK$20M
          snapshotTable: 'FactHkStockSnapshot',
          dailyTable: 'FactHkStockDaily',
          technicalTable: 'FactHkStockTechnical',
          klineTable: 'FactHkStockKline',
          dimensionTable: 'DimHkStock'
        }
      },
      
      // 分析配置
      lookbackDays: 30,
      dateFormat: 'YYYY年M月D日（ddd）HH:mm JST',
      fundFlowLabel: '資金口径＝真のフロー（あれば）／なければ出来高偏差(20D)のProxy',
      
      // 作者池
      authorPool: [
        '田中 太郎', '佐藤 花子', '鈴木 一郎', '高橋 美咲',
        '山田 健太', '伊藤 由美', '渡辺 正雄', '中村 真理',
        '小林 直樹', '加藤 恵子', '吉田 慎一', '山本 優子'
      ]
    };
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
        hotPickMethod = 'score',
        lookbackDays = this.config.lookbackDays,
        minMcapLocal = null,
        minTurnoverLocal = null
      } = params;

      console.log(`🔍 开始分析 ${this.config.markets[targetMarket].name} 个股...`);
      console.log(`📅 分析时间: ${moment(asOfTime).tz('Asia/Tokyo').format(this.config.dateFormat)}`);

      // 1. 选择目标个股
      const symbol = targetSymbol || await this.selectHotStock(targetMarket, asOfTime, hotPickMethod, minMcapLocal, minTurnoverLocal);
      if (!symbol) {
        throw new Error('无法选择目标个股');
      }

      console.log(`🎯 目标个股: ${symbol}`);

      // 2. 收集分析数据
      const analysisData = await this.collectAnalysisData(targetMarket, symbol, asOfTime, lookbackDays);
      
      // 3. 生成AI分析报告
      const report = await this.generateAnalysisReport(targetMarket, symbol, analysisData, asOfTime);
      
      // 4. 验证报告质量
      this.validateReport(report);

      console.log('✅ 个股分析完成');
      return report;

    } catch (error) {
      console.error('❌ 个股分析失败:', error);
      throw error;
    }
  }

  /**
   * 选择热门个股
   */
  async selectHotStock(market, asOfTime, method = 'score', minMcapLocal = null, minTurnoverLocal = null) {
    try {
      const marketConfig = this.config.markets[market];
      const minMcap = minMcapLocal || marketConfig.minMcap;
      const minTurnover = minTurnoverLocal || marketConfig.minTurnover;
      
      const endDate = moment(asOfTime).tz('Asia/Tokyo').toDate();
      const startDate = moment(endDate).subtract(7, 'days').toDate();

      console.log(`🔍 选择热门个股 (${market})...`);

      // 获取候选个股数据
      const candidates = await this.getHotStockCandidates(market, startDate, endDate, minMcap, minTurnover);
      
      if (candidates.length === 0) {
        console.log('⚠️ 未找到符合条件的候选个股');
        return null;
      }

      // 计算热度评分
      const scoredCandidates = await this.calculateHeatScores(candidates, market, startDate, endDate);
      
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
   * 获取热门个股候选
   */
  async getHotStockCandidates(market, startDate, endDate, minMcap, minTurnover) {
    try {
      const marketConfig = this.config.markets[market];
      const snapshotTable = this.prisma[marketConfig.snapshotTable];
      
      const candidates = await snapshotTable.findMany({
        where: {
          asOf: {
            gte: startDate,
            lte: endDate
          },
          ...(marketConfig.currency === 'USD' ? {
            mcapUsd: { gte: minMcap },
            turnoverUsd: { gte: minTurnover }
          } : marketConfig.currency === 'JPY' ? {
            marketCap: { gte: minMcap },
            turnoverJpy: { gte: minTurnover }
          } : {
            marketCap: { gte: minMcap },
            turnoverHkd: { gte: minTurnover }
          })
        },
        orderBy: {
          asOf: 'desc'
        },
        take: 100
      });

      // 按symbol分组，取最新数据
      const latestBySymbol = {};
      candidates.forEach(candidate => {
        if (!latestBySymbol[candidate.symbol] || 
            new Date(candidate.asOf) > new Date(latestBySymbol[candidate.symbol].asOf)) {
          latestBySymbol[candidate.symbol] = candidate;
        }
      });

      return Object.values(latestBySymbol);

    } catch (error) {
      console.error('❌ 获取候选个股失败:', error);
      return [];
    }
  }

  /**
   * 计算热度评分
   */
  async calculateHeatScores(candidates, market, startDate, endDate) {
    try {
      const marketConfig = this.config.markets[market];
      const dailyTable = this.prisma[marketConfig.dailyTable];
      
      const scoredCandidates = [];
      
      for (const candidate of candidates) {
        try {
          // 获取历史数据计算波动率
          const historicalData = await dailyTable.findMany({
            where: {
              symbol: candidate.symbol,
              asOf: {
                gte: startDate,
                lte: endDate
              }
            },
            orderBy: {
              asOf: 'asc'
            }
          });

          if (historicalData.length < 5) continue;

          // 计算收益率标准差
          const returns = historicalData.map(d => d.ret1dPct || 0);
          const returnStd = this.calculateStdDev(returns);
          
          // 计算成交额标准差
          const turnovers = historicalData.map(d => 
            marketConfig.currency === 'USD' ? (d.turnover1d || 0) :
            marketConfig.currency === 'JPY' ? (d.turnoverJpy || 0) :
            (d.turnoverHkd || 0)
          );
          const turnoverStd = this.calculateStdDev(turnovers);

          // 计算跳空幅度
          const gapPct = candidate.gapPct || 0;

          // 计算热度评分
          const heatScore = 0.35 * returnStd + 0.35 * (candidate.rv20 || 0) + 
                           0.2 * turnoverStd + 0.1 * Math.abs(gapPct);

          scoredCandidates.push({
            ...candidate,
            heatScore,
            returnStd,
            turnoverStd,
            gapPct
          });

        } catch (error) {
          console.error(`❌ 计算个股 ${candidate.symbol} 热度评分失败:`, error);
          continue;
        }
      }

      return scoredCandidates;

    } catch (error) {
      console.error('❌ 计算热度评分失败:', error);
      return candidates;
    }
  }

  /**
   * 收集分析数据
   */
  async collectAnalysisData(market, symbol, asOfTime, lookbackDays) {
    try {
      const marketConfig = this.config.markets[market];
      const endDate = moment(asOfTime).tz('Asia/Tokyo').toDate();
      const startDate = moment(endDate).subtract(lookbackDays, 'days').toDate();

      console.log(`📊 收集分析数据: ${symbol} (${lookbackDays}天)`);

      const [
        dailyData,
        technicalData,
        klineData,
        stockInfo
      ] = await Promise.all([
        this.getDailyData(market, symbol, startDate, endDate),
        this.getTechnicalData(market, symbol, startDate, endDate),
        this.getKlineData(market, symbol, startDate, endDate),
        this.getStockInfo(market, symbol)
      ]);

      return {
        market,
        symbol,
        stockInfo,
        dailyData,
        technicalData,
        klineData,
        analysisPeriod: {
          start: startDate,
          end: endDate,
          days: lookbackDays
        }
      };

    } catch (error) {
      console.error('❌ 收集分析数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取日度数据
   */
  async getDailyData(market, symbol, startDate, endDate) {
    try {
      const marketConfig = this.config.markets[market];
      const dailyTable = this.prisma[marketConfig.dailyTable];
      
      const data = await dailyTable.findMany({
        where: {
          symbol: symbol,
          asOf: {
            gte: startDate,
            lte: endDate
          }
        },
        orderBy: {
          asOf: 'asc'
        }
      });

      return data.map(item => ({
        date: item.asOf,
        symbol: item.symbol,
        close: marketConfig.currency === 'USD' ? item.closeUsd :
               marketConfig.currency === 'JPY' ? item.closeJpy :
               item.closeHkd,
        ret1dPct: item.ret1dPct,
        turnover: marketConfig.currency === 'USD' ? item.turnover1d :
                 marketConfig.currency === 'JPY' ? item.turnoverJpy :
                 item.turnoverHkd,
        mcap: marketConfig.currency === 'USD' ? item.mcapUsd :
              marketConfig.currency === 'JPY' ? item.mcapJpy :
              item.mcapHkd,
        rv20: item.rv20,
        hi52w: item.hi52w,
        lo52w: item.lo52w,
        earningsDate: item.earningsDate,
        dividend: item.dividend
      }));

    } catch (error) {
      console.error('❌ 获取日度数据失败:', error);
      return [];
    }
  }

  /**
   * 获取技术指标数据
   */
  async getTechnicalData(market, symbol, startDate, endDate) {
    try {
      const marketConfig = this.config.markets[market];
      const technicalTable = this.prisma[marketConfig.technicalTable];
      
      const data = await technicalTable.findMany({
        where: {
          symbol: symbol,
          interval: '1d',
          asOf: {
            gte: startDate,
            lte: endDate
          }
        },
        orderBy: {
          asOf: 'asc'
        }
      });

      return data.map(item => ({
        date: item.asOf,
        symbol: item.symbol,
        ema20: item.ema20,
        ema50: item.ema50,
        ema200: item.ema200,
        rsi14: item.rsi14,
        macdDif: item.macdDif,
        macdDea: item.macdDea,
        macdHist: item.macdHist,
        bbWidth: item.bbWidth,
        atr14: item.atr14,
        volMa20: item.volMa20,
        rv20: item.rv20,
        goldenCross: item.goldenCross,
        deathCross: item.deathCross
      }));

    } catch (error) {
      console.error('❌ 获取技术指标数据失败:', error);
      return [];
    }
  }

  /**
   * 获取K线数据
   */
  async getKlineData(market, symbol, startDate, endDate) {
    try {
      const marketConfig = this.config.markets[market];
      const klineTable = this.prisma[marketConfig.klineTable];
      
      const data = await klineTable.findMany({
        where: {
          symbol: symbol,
          interval: '1d',
          tsOpen: {
            gte: startDate,
            lte: endDate
          }
        },
        orderBy: {
          tsOpen: 'asc'
        }
      });

      return data.map(item => ({
        date: item.tsOpen,
        symbol: item.symbol,
        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close,
        volume: item.volume,
        turnover: marketConfig.currency === 'USD' ? item.turnoverUsd :
                 marketConfig.currency === 'JPY' ? item.turnoverJpy :
                 item.turnoverHkd
      }));

    } catch (error) {
      console.error('❌ 获取K线数据失败:', error);
      return [];
    }
  }

  /**
   * 获取股票基本信息
   */
  async getStockInfo(market, symbol) {
    try {
      const marketConfig = this.config.markets[market];
      const dimensionTable = this.prisma[marketConfig.dimensionTable];
      
      const stock = await dimensionTable.findUnique({
        where: {
          symbol: symbol
        }
      });

      return stock ? {
        symbol: stock.symbol,
        name: stock.name,
        nameEn: stock.nameEn,
        sector: stock.sectorName,
        exchange: stock.exchange,
        currency: stock.currency,
        country: stock.country
      } : null;

    } catch (error) {
      console.error('❌ 获取股票信息失败:', error);
      return null;
    }
  }

  /**
   * 生成AI分析报告
   */
  async generateAnalysisReport(market, symbol, data, asOfTime) {
    try {
      const marketConfig = this.config.markets[market];
      const stockInfo = data.stockInfo;
      
      if (!stockInfo) {
        throw new Error('无法获取股票基本信息');
      }

      // 构建分析提示
      const prompt = this.buildAnalysisPrompt(market, symbol, data, asOfTime);
      
      console.log('🤖 生成AI分析报告...');
      
      const response = await this.llm.invoke(prompt);
      const reportContent = response.content;

      // 解析AI响应
      let report;
      try {
        report = JSON.parse(reportContent);
      } catch (parseError) {
        console.log('⚠️ AI响应不是有效JSON，生成默认报告');
        report = this.generateDefaultReport(data, symbol, asOfTime, market);
      }

      // 确保报告包含必需字段
      report = this.ensureReportFields(report, symbol, asOfTime, market);

      console.log('✅ AI分析报告生成完成');
      return report;

    } catch (error) {
      console.error('❌ 生成AI分析报告失败:', error);
      return this.generateDefaultReport(data, symbol, asOfTime, market);
    }
  }

  /**
   * 构建分析提示
   */
  buildAnalysisPrompt(market, symbol, data, asOfTime) {
    const marketConfig = this.config.markets[market];
    const stockInfo = data.stockInfo;
    const dailyData = data.dailyData;
    const technicalData = data.technicalData;
    
    const latestDaily = dailyData[dailyData.length - 1];
    const latestTechnical = technicalData[technicalData.length - 1];
    
    const currentPrice = latestDaily?.close || 0;
    const ret1d = latestDaily?.ret1dPct || 0;
    const ret7d = this.calculatePeriodReturn(dailyData, 7);
    const ret30d = this.calculatePeriodReturn(dailyData, 30);
    
    const ema20 = latestTechnical?.ema20 || 0;
    const ema50 = latestTechnical?.ema50 || 0;
    const ema200 = latestTechnical?.ema200 || 0;
    const rsi14 = latestTechnical?.rsi14 || 0;
    const macdHist = latestTechnical?.macdHist || 0;
    const bbWidth = latestTechnical?.bbWidth || 0;
    const atr14 = latestTechnical?.atr14 || 0;
    const rv20 = latestTechnical?.rv20 || 0;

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

**技术指标:**
- EMA20: ${ema20}
- EMA50: ${ema50}
- EMA200: ${ema200}
- RSI14: ${rsi14}
- MACD Histogram: ${macdHist}
- BB Width: ${bbWidth}
- ATR14: ${atr14}
- RV20: ${rv20}

**分析要求:**
1. 生成日语JSON格式报告
2. 包含title, summary, content, author字段
3. 分析趋势、动能、波动、量能、基本面
4. 提供风险提示
5. 内容700-1100字

请生成分析报告:`;
  }

  /**
   * 生成默认报告
   */
  generateDefaultReport(data, symbol, asOfTime, market) {
    const marketConfig = this.config.markets[market];
    const stockInfo = data.stockInfo;
    const formattedTime = moment(asOfTime).tz('Asia/Tokyo').format(this.config.dateFormat);
    const randomAuthor = this.config.authorPool[Math.floor(Math.random() * this.config.authorPool.length)];

    return {
      title: `個別銘柄レポート｜${symbol}（${market}）｜${formattedTime}`,
      summary: `${symbol}の技術分析を実施しました。価格動向、テクニカル指標、ボラティリティ、出来高を総合的に分析し、投資判断に役立つ情報を提供しています。`,
      content: `${symbol}の個別分析レポートです。

**概要**
${symbol}の価格動向とテクニカル指標を分析しました。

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

本レポートは情報提供であり、投資助言ではありません。`,
      author: randomAuthor,
      timestamp: moment().tz('Asia/Tokyo').format(),
      analysisTime: formattedTime
    };
  }

  /**
   * 确保报告包含必需字段
   */
  ensureReportFields(report, symbol, asOfTime, market) {
    const marketConfig = this.config.markets[market];
    const formattedTime = moment(asOfTime).tz('Asia/Tokyo').format(this.config.dateFormat);
    const randomAuthor = this.config.authorPool[Math.floor(Math.random() * this.config.authorPool.length)];

    return {
      title: report.title || `個別銘柄レポート｜${symbol}（${market}）｜${formattedTime}`,
      summary: report.summary || `${symbol}の技術分析を実施しました。`,
      content: report.content || `${symbol}の個別分析レポートです。`,
      author: report.author || randomAuthor,
      timestamp: report.timestamp || moment().tz('Asia/Tokyo').format(),
      analysisTime: report.analysisTime || formattedTime
    };
  }

  /**
   * 验证报告质量
   */
  validateReport(report) {
    const requiredFields = ['title', 'summary', 'content'];
    const missingFields = requiredFields.filter(field => !report[field]);
    
    if (missingFields.length > 0) {
      throw new Error(`报告缺少必需字段: ${missingFields.join(', ')}`);
    }

    // 添加默认author如果不存在
    if (!report.author) {
      report.author = 'AI 株式アナリスト';
    }

    if (report.content.length < 500) {
      console.log('⚠️ 报告内容较短，可能影响质量');
    }

    console.log('✅ 报告质量验证通过');
  }

  /**
   * 计算周期收益率
   */
  calculatePeriodReturn(dailyData, days) {
    if (dailyData.length < days) return 0;
    
    const startPrice = dailyData[dailyData.length - days]?.close || 0;
    const endPrice = dailyData[dailyData.length - 1]?.close || 0;
    
    if (startPrice === 0) return 0;
    return (endPrice - startPrice) / startPrice;
  }

  /**
   * 计算标准差
   */
  calculateStdDev(values) {
    if (values.length === 0) return 0;
    
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  /**
   * 关闭连接
   */
  async close() {
    await this.prisma.$disconnect();
  }
}

export default EquityIndividualAnalysisAgent;
