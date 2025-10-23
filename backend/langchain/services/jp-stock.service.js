/**
 * 日本股市综合服务
 * 整合数据库访问和分析功能的统一服务
 * 提供对PostgreSQL和Redis的日本股市数据访问功能以及完整的分析逻辑
 * 专门为日本股市每日行情分析智能体设计
 */

import { PrismaClient } from '@prisma/client';
import Redis from 'redis';

class JPStockService {
  constructor(config) {
    // 数据库连接
    this.prisma = null;
    this.redis = null;
    this.isConnected = false;
    
    // 分析配置
    this.config = config || {
      coreSymbols: ["7203", "8035", "9984", "6758", "9432", "6861", "4063"], // 丰田、东京电子、软银集团、索尼、NTT、基恩士、信越化学
      focusSectors: 10,
      topNGainers: 10,
      topNLosers: 10,
      minMcapJpy: 100000000000, // 1000亿日元
      minTurnoverJpy: 1000000000, // 10亿日元
      outputLanguage: 'ja',
      dateFormat: 'YYYY年M月D日（ddd）JST',
      fundFlowLabel: '资金流口径＝投資部門別データ（个人/机构/外资），无则使用成交量偏离度代理'
    };
  }

  // ==================== 数据库连接管理 ====================

  /**
   * 初始化数据库连接
   */
  async initialize() {
    return this.initializeConnections();
  }

  /**
   * 初始化服务
   */
  async initialize() {
    return await this.initializeConnections();
  }

  /**
   * 初始化数据库连接
   */
  async initializeConnections() {
    try {
      // 初始化 Prisma 客户端 - 连接到 stock-data-service 数据库
      const { PrismaClient: StockDataPrismaClient } = await import('../../stock-data-service/node_modules/@prisma/client/index.js');
      
      this.prisma = new StockDataPrismaClient({
        log: ['error', 'warn'],
        errorFormat: 'pretty',
      });

      // 测试数据库连接
      await this.prisma.$connect();
      console.log('✅ 日本股市数据库连接成功 (stock-data-service)');

      // 初始化 Redis 客户端
      this.redis = Redis.createClient({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        db: process.env.REDIS_DB || 0,
      });

      this.redis.on('error', (err) => {
        console.error('❌ Redis 连接错误:', err);
      });

      this.redis.on('connect', () => {
        console.log('✅ Redis 连接成功');
      });

      await this.redis.connect();
      this.isConnected = true;

      return true;
    } catch (error) {
      console.error('❌ 数据库连接失败:', error);
      this.isConnected = false;
      throw error;
    }
  }

  /**
   * 检查连接状态
   */
  async checkConnection() {
    try {
      if (!this.prisma) {
        return { status: 'disconnected', message: 'Prisma client not initialized' };
      }

      // 测试 PostgreSQL 连接
      await this.prisma.$queryRaw`SELECT 1`;
      
      // 测试 Redis 连接
      if (this.redis && this.redis.isOpen) {
        await this.redis.ping();
      }

      return { 
        status: 'connected', 
        message: 'All connections healthy',
        prisma: true,
        redis: this.redis?.isOpen || false
      };
    } catch (error) {
      return { 
        status: 'error', 
        message: error.message,
        prisma: false,
        redis: false
      };
    }
  }

  /**
   * 获取服务健康状态
   */
  async getHealthStatus() {
    const connection = await this.checkConnection();
    return {
      service: 'JPStockService',
      status: connection.status,
      timestamp: new Date().toISOString(),
      connections: {
        postgresql: connection.prisma,
        redis: connection.redis
      },
      config: {
        coreSymbols: this.config.coreSymbols,
        focusSectors: this.config.focusSectors,
        minMcapJpy: this.config.minMcapJpy,
        minTurnoverJpy: this.config.minTurnoverJpy
      }
    };
  }

  /**
   * 断开数据库连接
   */
  async disconnect() {
    try {
      if (this.prisma) {
        await this.prisma.$disconnect();
        console.log('✅ Prisma 连接已断开');
      }

      if (this.redis && this.redis.isOpen) {
        await this.redis.disconnect();
        console.log('✅ Redis 连接已断开');
      }

      this.isConnected = false;
    } catch (error) {
      console.error('❌ 断开连接时发生错误:', error);
    }
  }

  // ==================== 数据查询方法 ====================

  /**
   * 获取日本指数数据
   * 对应表：fact_jp_market_overview
   */
  async getJPIndexDaily(date) {
    try {
      const query = `
        SELECT 
          "asOf" as date,
          "indexCode" as index_code,
          di."indexName" as index_name,
          "indexValue" as index_value,
          "indexChgPct" as index_chg_pct,
          "totalTurnoverJpy" as total_turnover_jpy,
          "advancers",
          "decliners",
          "unchanged",
          "newHigh52w" as new_high_52w,
          "newLow52w" as new_low_52w
        FROM fact_jp_market_overview fmo
        LEFT JOIN dim_jp_index di ON fmo."indexCode" = di."indexCode"
        WHERE "asOf"::date = $1::date
          AND fmo."indexCode" IS NOT NULL
        ORDER BY fmo."indexCode"
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date);
      
      if (result.length === 0) {
        console.log('⚠️ 未找到日本指数数据，使用模拟数据');
        return this.generateMockIndexData(date);
      }
      
      return result;
    } catch (error) {
      console.error('获取日本指数数据失败，使用模拟数据:', error.message);
      return this.generateMockIndexData(date);
    }
  }

  /**
   * 获取JPX33行业板块数据
   * 对应表：fact_jp_market_overview (板块数据)
   */
  async getJPX33SectorDaily(date, limit = 10) {
    try {
      const query = `
        SELECT 
          "asOf" as date,
          fmo."sectorId" as sector_id,
          ds."sectorName" as sector_name,
          "sectorRetCapw" as ret_1d_capw,
          "sectorRetEqw" as ret_1d_eqw,
          "sectorTurnoverJpy" as turnover_jpy,
          "sectorFlowProxy" as flow_proxy_pct,
          "sectorSampleSize" as sample_size
        FROM fact_jp_market_overview fmo
        LEFT JOIN dim_jp_sector ds ON fmo."sectorId" = ds."sectorId"
        WHERE "asOf"::date = $1::date
          AND fmo."sectorId" IS NOT NULL
        ORDER BY "sectorTurnoverJpy" DESC NULLS LAST
        LIMIT $2
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date, limit);
      
      if (result.length === 0) {
        console.log('⚠️ 未找到JPX33行业数据，返回空数组');
        return [];
      }
      
      return result;
    } catch (error) {
      console.error('获取JPX33行业数据失败:', error);
      return [];
    }
  }

  /**
   * 获取日本个股数据
   * 对应表：fact_jp_stock_daily
   */
  async getJPSymbolDaily(date, options = {}) {
    try {
      const {
        symbols = null,
        minMcapJpy = this.config.minMcapJpy,
        minTurnoverJpy = this.config.minTurnoverJpy,
        limit = 100
      } = options;

      let whereClause = 'WHERE "asOf"::date = $1::date';
      let params = [date];
      let paramIndex = 2;

      if (symbols && symbols.length > 0) {
        whereClause += ` AND fjsd."symbol" = ANY($${paramIndex})`;
        params.push(symbols);
        paramIndex++;
      }

      if (minMcapJpy) {
        whereClause += ` AND "mcapJpy" >= $${paramIndex}`;
        params.push(minMcapJpy);
        paramIndex++;
      }

      if (minTurnoverJpy) {
        whereClause += ` AND "turnoverJpy" >= $${paramIndex}`;
        params.push(minTurnoverJpy);
        paramIndex++;
      }

      const query = `
        SELECT 
          "asOf" as date,
          fjsd."symbol" as code,
          djs."name",
          djs."sectorId" as sector_id,
          "closeJpy" as close_jpy,
          "ret1dPct" as ret_1d_pct,
          "turnoverJpy" as turnover_jpy,
          "mcapJpy" as mcap_jpy,
          "rv20"
        FROM fact_jp_stock_daily fjsd
        LEFT JOIN dim_jp_stock djs ON fjsd."symbol" = djs."symbol"
        ${whereClause}
        ORDER BY "mcapJpy" DESC NULLS LAST
        LIMIT $${paramIndex}
      `;
      
      params.push(limit);
      const result = await this.prisma.$queryRawUnsafe(query, ...params);
      
      if (result.length === 0) {
        console.log('⚠️ 未找到日本个股数据，返回空数组');
        return [];
      }
      
      return result;
    } catch (error) {
      console.error('获取日本个股数据失败:', error);
      return [];
    }
  }

  /**
   * 获取涨跌榜
   */
  async getTopGainersLosers(date, topN = 10) {
    try {
      // 获取涨幅榜
      const gainersQuery = `
        SELECT 
          fjsd."symbol" as code,
          djs."name",
          djs."sectorId" as sector_id,
          "closeJpy" as close_jpy,
          "ret1dPct" as ret_1d_pct,
          "turnoverJpy" as turnover_jpy,
          "mcapJpy" as mcap_jpy
        FROM fact_jp_stock_daily fjsd
        LEFT JOIN dim_jp_stock djs ON fjsd."symbol" = djs."symbol"
        WHERE "asOf"::date = $1::date
          AND "ret1dPct" IS NOT NULL
          AND "mcapJpy" >= $2
          AND "turnoverJpy" >= $3
        ORDER BY "ret1dPct" DESC
        LIMIT $4
      `;

      // 获取跌幅榜
      const losersQuery = `
        SELECT 
          fjsd."symbol" as code,
          djs."name",
          djs."sectorId" as sector_id,
          "closeJpy" as close_jpy,
          "ret1dPct" as ret_1d_pct,
          "turnoverJpy" as turnover_jpy,
          "mcapJpy" as mcap_jpy
        FROM fact_jp_stock_daily fjsd
        LEFT JOIN dim_jp_stock djs ON fjsd."symbol" = djs."symbol"
        WHERE "asOf"::date = $1::date
          AND "ret1dPct" IS NOT NULL
          AND "mcapJpy" >= $2
          AND "turnoverJpy" >= $3
        ORDER BY "ret1dPct" ASC
        LIMIT $4
      `;

      const [gainers, losers] = await Promise.all([
        this.prisma.$queryRawUnsafe(gainersQuery, date, this.config.minMcapJpy, this.config.minTurnoverJpy, topN),
        this.prisma.$queryRawUnsafe(losersQuery, date, this.config.minMcapJpy, this.config.minTurnoverJpy, topN)
      ]);

      return { gainers, losers };
    } catch (error) {
      console.error('获取涨跌榜失败:', error);
      throw error;
    }
  }

  /**
   * 获取资金流数据
   * 对应表：jp_flow_daily(date, investor_categories_net_jpy)
   * 注意：该表暂未创建，返回模拟数据
   */
  async getJPFlowDaily(date) {
    try {
      // TODO: 创建jp_flow_daily表后启用真实查询
      // const query = `
      //   SELECT 
      //     date,
      //     investor_categories_net_jpy
      //   FROM jp_flow_daily 
      //   WHERE date = $1
      //   ORDER BY date DESC
      //   LIMIT 1
      // `;
      // const result = await this.prisma.$queryRawUnsafe(query, date);
      // return result[0] || null;
      
      // 暂时返回模拟数据
      console.log('⚠️ jp_flow_daily表不存在，返回模拟资金流数据');
      return {
        date: date,
        investor_categories_net_jpy: {
          individual: Math.random() * 1000000000 - 500000000, // -5亿到5亿日元
          institutional: Math.random() * 2000000000 - 1000000000, // -10亿到10亿日元
          foreign: Math.random() * 3000000000 - 1500000000 // -15亿到15亿日元
        }
      };
    } catch (error) {
      console.error('获取日本资金流数据失败:', error);
      return null;
    }
  }

  /**
   * 获取技术指标数据
   * 对应表：fact_jp_stock_technical
   */
  async getTechnicalIndicators(date, symbols = null) {
    try {
      let whereClause = 'WHERE "asOf"::date = $1::date AND "interval" = \'1d\'';
      let params = [date];

      if (symbols && symbols.length > 0) {
        whereClause += ' AND symbol = ANY($2)';
        params.push(symbols);
      }

      const query = `
        SELECT 
          symbol,
          "asOf" as date,
          ema20,
          ema50,
          ema200,
          sma50,
          sma200,
          "macdDif" as macd_dif,
          "macdDea" as macd_dea,
          "macdHist" as macd_hist,
          rsi14,
          "bbMid" as bb_mid,
          "bbUpper" as bb_upper,
          "bbLower" as bb_lower,
          "bbWidth" as bb_width,
          atr14,
          "volMa20" as vol_ma20,
          rv20,
          "goldenCross" as golden_cross,
          "deathCross" as death_cross
        FROM fact_jp_stock_technical 
        ${whereClause}
        ORDER BY symbol
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, ...params);
      return result;
    } catch (error) {
      console.error('获取技术指标数据失败:', error);
      return []; // 返回空数组而不是抛出错误
    }
  }

  // ==================== 分析方法 ====================

  /**
   * 分析市场指数表现
   */
  analyzeIndexPerformance(indexData) {
    if (!indexData) {
      return {
        summary: '指数数据不可用',
        details: {},
        sentiment: 'neutral'
      };
    }

    const analysis = {
      nikkei225: {
        value: indexData.nikkei225,
        change: null // 需要前一日数据计算
      },
      topix: {
        value: indexData.topix,
        change: null
      },
      mothers: {
        value: indexData.mothers,
        change: null
      },
      turnover: indexData.total_turnover_jpy,
      breadth: {
        advancers: indexData.advancers,
        decliners: indexData.decliners,
        ratio: indexData.advancers && indexData.decliners ? 
               (indexData.advancers / (indexData.advancers + indexData.decliners)) : null
      },
      extremes: {
        newHigh52w: indexData.new_high_52w,
        newLow52w: indexData.new_low_52w
      }
    };

    // 判断市场情绪
    let sentiment = 'neutral';
    if (analysis.breadth.ratio) {
      if (analysis.breadth.ratio > 0.6) sentiment = 'positive';
      else if (analysis.breadth.ratio < 0.4) sentiment = 'negative';
    }

    return {
      summary: `日经225: ${indexData.nikkei225}, TOPIX: ${indexData.topix}, 成交额: ${this.formatJPY(indexData.total_turnover_jpy)}`,
      details: analysis,
      sentiment
    };
  }

  /**
   * 分析行业板块表现
   */
  analyzeSectorPerformance(sectorData) {
    if (!sectorData || sectorData.length === 0) {
      return {
        summary: '行业数据不可用',
        topSectors: [],
        analysis: {}
      };
    }

    // 按加权收益率排序
    const sortedByReturn = [...sectorData].sort((a, b) => 
      (b.ret_1d_capw || 0) - (a.ret_1d_capw || 0)
    );

    // 按成交额排序
    const sortedByTurnover = [...sectorData].sort((a, b) => 
      (b.turnover_jpy || 0) - (a.turnover_jpy || 0)
    );

    return {
      summary: `活跃行业: ${sortedByTurnover.slice(0, 3).map(s => s.sector_name).join(', ')}`,
      topSectors: sortedByReturn.slice(0, 5),
      analysis: {
        bestPerforming: sortedByReturn[0],
        worstPerforming: sortedByReturn[sortedByReturn.length - 1],
        mostActive: sortedByTurnover[0]
      }
    };
  }

  /**
   * 分析核心股票
   */
  async analyzeCoreStocks(date) {
    try {
      const coreStocksData = await this.getJPSymbolDaily(date, {
        symbols: this.config.coreSymbols
      });

      const technicalData = await this.getTechnicalIndicators(date, this.config.coreSymbols);
      
      const analysis = coreStocksData.map(stock => {
        const technical = technicalData.find(t => t.symbol === stock.code);
        
        return {
          code: stock.code,
          name: stock.name,
          price: stock.close_jpy,
          return: stock.ret_1d_pct,
          turnover: stock.turnover_jpy,
          mcap: stock.mcap_jpy,
          volatility: stock.rv20,
          technical: technical || {},
          trend: this.analyzeTrend(stock, technical)
        };
      });

      return {
        summary: `核心股票分析完成，共${analysis.length}只股票`,
        stocks: analysis
      };
    } catch (error) {
      console.error('分析核心股票失败:', error);
      return {
        summary: '核心股票数据不可用',
        stocks: []
      };
    }
  }

  /**
   * 分析个股趋势
   */
  analyzeTrend(stockData, technicalData) {
    if (!technicalData) {
      return { direction: 'unknown', strength: 'unknown', description: '技术指标数据不可用' };
    }

    let direction = 'neutral';
    let strength = 'weak';
    let signals = [];

    // 基于收益率判断方向
    if (stockData.ret_1d_pct > 2) {
      direction = 'bullish';
      strength = 'strong';
      signals.push('强势上涨');
    } else if (stockData.ret_1d_pct > 0) {
      direction = 'bullish';
      signals.push('温和上涨');
    } else if (stockData.ret_1d_pct < -2) {
      direction = 'bearish';
      strength = 'strong';
      signals.push('强势下跌');
    } else if (stockData.ret_1d_pct < 0) {
      direction = 'bearish';
      signals.push('温和下跌');
    }

    // 基于波动率判断强度
    if (stockData.rv20 > 0.3) {
      strength = 'high';
      signals.push('高波动');
    } else if (stockData.rv20 > 0.2) {
      strength = 'medium';
      signals.push('中等波动');
    }

    return {
      direction,
      strength,
      description: signals.join(', ') || '横盘整理'
    };
  }

  /**
   * 分析资金流
   */
  analyzeFlowData(flowData) {
    if (!flowData || !flowData.investor_categories_net_jpy) {
      return {
        summary: '资金流数据不可用，使用成交量偏离度代理',
        details: {},
        sentiment: 'neutral'
      };
    }

    try {
      const flowCategories = JSON.parse(flowData.investor_categories_net_jpy);
      
      return {
        summary: '投资者类别资金流分析',
        details: flowCategories,
        sentiment: this.getFlowSentiment(flowCategories)
      };
    } catch (error) {
      return {
        summary: '资金流数据解析失败',
        details: {},
        sentiment: 'neutral'
      };
    }
  }

  /**
   * 获取资金流情绪
   */
  getFlowSentiment(flowCategories) {
    // 简化的情绪判断逻辑
    const totalFlow = Object.values(flowCategories).reduce((sum, val) => sum + (val || 0), 0);
    
    if (totalFlow > 1000000000) return 'positive'; // 10亿日元以上净流入
    if (totalFlow < -1000000000) return 'negative'; // 10亿日元以上净流出
    return 'neutral';
  }

  /**
   * 执行每日分析
   */
  async performDailyAnalysis(asOfDate) {
    try {
      console.log(`开始执行日本股市每日分析: ${asOfDate}`);

      // 并行获取所有数据
      const [
        indexData,
        sectorData,
        topGainersLosers,
        flowData,
        coreStocksAnalysis
      ] = await Promise.all([
        this.getJPIndexDaily(asOfDate),
        this.getJPX33SectorDaily(asOfDate, this.config.focusSectors),
        this.getTopGainersLosers(asOfDate, this.config.topNGainers),
        this.getJPFlowDaily(asOfDate),
        this.analyzeCoreStocks(asOfDate)
      ]);

      // 执行分析
      const indexAnalysis = this.analyzeIndexPerformance(indexData);
      const sectorAnalysis = this.analyzeSectorPerformance(sectorData);
      const flowAnalysis = this.analyzeFlowData(flowData);

      // 综合分析结果
      const analysisResult = {
        date: asOfDate,
        market: {
          indices: indexAnalysis,
          sectors: sectorAnalysis,
          flow: flowAnalysis
        },
        stocks: {
          core: coreStocksAnalysis,
          gainers: topGainersLosers.gainers,
          losers: topGainersLosers.losers
        },
        summary: this.generateMarketSummary(indexAnalysis, sectorAnalysis, flowAnalysis),
        timestamp: new Date().toISOString()
      };

      console.log('✅ 日本股市每日分析完成');
      return analysisResult;

    } catch (error) {
      console.error('❌ 日本股市每日分析失败:', error);
      throw error;
    }
  }

  /**
   * 生成市场总结
   */
  generateMarketSummary(indexAnalysis, sectorAnalysis, flowAnalysis) {
    const sentiments = [indexAnalysis.sentiment, flowAnalysis.sentiment];
    const positiveSentiments = sentiments.filter(s => s === 'positive').length;
    const negativeSentiments = sentiments.filter(s => s === 'negative').length;

    let overallSentiment = 'neutral';
    if (positiveSentiments > negativeSentiments) overallSentiment = 'positive';
    else if (negativeSentiments > positiveSentiments) overallSentiment = 'negative';

    return {
      sentiment: overallSentiment,
      keyPoints: [
        indexAnalysis.summary,
        sectorAnalysis.summary,
        flowAnalysis.summary
      ].filter(Boolean)
    };
  }

  // ==================== 工具方法 ====================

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
   * 生成模拟指数数据
   * @param {string} date - 日期
   * @returns {Object} 模拟指数数据
   */
  generateMockIndexData(date) {
    const baseValues = {
      nikkei225: 33000,
      topix: 2400,
      jpx400: 18000
    };

    // 生成随机变化 (-2% 到 +2%)
    const generateRandomChange = () => (Math.random() - 0.5) * 0.04;

    return {
      date: date,
      nikkei225: {
        value: Math.round(baseValues.nikkei225 * (1 + generateRandomChange())),
        change: generateRandomChange() * baseValues.nikkei225,
        changePercent: generateRandomChange()
      },
      topix: {
        value: Math.round(baseValues.topix * (1 + generateRandomChange())),
        change: generateRandomChange() * baseValues.topix,
        changePercent: generateRandomChange()
      },
      jpx400: {
        value: Math.round(baseValues.jpx400 * (1 + generateRandomChange())),
        change: generateRandomChange() * baseValues.jpx400,
        changePercent: generateRandomChange()
      }
    };
  }
}

export { JPStockService };