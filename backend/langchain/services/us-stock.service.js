/**
 * 美股综合服务
 * 整合数据库访问和分析功能的统一服务
 * 提供对PostgreSQL和Redis的美股数据访问功能以及完整的分析逻辑
 * 专门为美股市场每日行情分析智能体设计
 */

import { PrismaClient } from '@prisma/client';
import Redis from 'redis';

class USStockService {
  constructor(config) {
    // 数据库连接
    this.prisma = null;
    this.redis = null;
    this.isConnected = false;
    
    // 分析配置
    this.config = config || {
      coreSymbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "AVGO", "AMD"],
      focusSectors: 10,
      topNGainers: 10,
      topNLosers: 10,
      minMcapUsd: 2000000000,
      minTurnoverUsd: 50000000,
      outputLanguage: 'ja',
      dateFormat: 'YYYY年M月D日（ddd）JST',
      fundFlowLabel: '资金流口径＝ETF 申赎流入/流出，若无则采用成交量偏离度(20D)代理'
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
   * 初始化数据库连接
   */
  async initializeConnections() {
    try {
      // 初始化 Prisma 客户端
      this.prisma = new PrismaClient({
        log: ['error', 'warn'],
        errorFormat: 'pretty',
      });

      // 初始化 Redis 客户端
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
      this.redis = Redis.createClient({
        url: redisUrl,
        retry_strategy: (options) => {
          if (options.error && options.error.code === 'ECONNREFUSED') {
            console.error('Redis服务器拒绝连接');
            return new Error('Redis服务器拒绝连接');
          }
          if (options.total_retry_time > 1000 * 60 * 60) {
            return new Error('重试时间已用尽');
          }
          if (options.attempt > 10) {
            return undefined;
          }
          return Math.min(options.attempt * 100, 3000);
        }
      });

      await this.redis.connect();
      await this.prisma.$connect();
      
      this.isConnected = true;
      console.log('✅ 美股数据库连接初始化成功');
    } catch (error) {
      console.error('❌ 美股数据库连接初始化失败:', error);
      throw error;
    }
  }

  /**
   * 断开数据库连接
   */
  async disconnect() {
    try {
      if (this.prisma) {
        await this.prisma.$disconnect();
      }
      if (this.redis) {
        await this.redis.disconnect();
      }
      this.isConnected = false;
      console.log('✅ 美股数据库连接已断开');
    } catch (error) {
      console.error('❌ 断开美股数据库连接失败:', error);
    }
  }

  /**
   * 检查连接状态
   * @returns {boolean} 连接状态
   */
  isConnectionActive() {
    return this.isConnected;
  }

  /**
   * 获取数据库健康状态
   * @returns {Object} 健康状态
   */
  async getHealthStatus() {
    try {
      const postgresStatus = this.prisma ? 'connected' : 'disconnected';
      const redisStatus = this.redis && this.redis.isReady ? 'connected' : 'disconnected';
      
      return {
        postgres: postgresStatus,
        redis: redisStatus,
        overall: postgresStatus === 'connected' && redisStatus === 'connected' ? 'healthy' : 'unhealthy'
      };
    } catch (error) {
      return {
        postgres: 'error',
        redis: 'error',
        overall: 'unhealthy',
        error: error.message
      };
    }
  }

  // ==================== 数据查询方法 ====================

  /**
   * 获取美股指数总览数据
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @returns {Object} 美股指数总览数据
   */
  async getUSIndexOverview(date) {
    try {
      const query = `
        SELECT 
          "asOf" as date,
          "indexCode" as index_code,
          last as last_price,
          "chgIntradayPct" as chg_intraday_pct,
          "turnoverUsd" as total_turnover_usd,
          advancers,
          decliners,
          "newHigh52w" as new_high_52w,
          "newLow52w" as new_low_52w
        FROM fact_us_market_overview 
        WHERE DATE("asOf") = DATE($1::date)
        ORDER BY "asOf" DESC
        LIMIT 1
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date);
      
      if (result.length === 0) {
        console.warn(`⚠️ 未找到日期 ${date} 的美股指数数据`);
        return null;
      }

      return result[0];
    } catch (error) {
      console.error('❌ 获取美股指数总览数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取核心美股数据
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @param {Array} symbols - 股票代码列表
   * @returns {Array} 核心美股数据
   */
  async getCoreUSStocksData(date, symbols) {
    try {
      const symbolsStr = symbols.map(s => `'${s}'`).join(',');
      
      const query = `
        SELECT 
          DATE(d."asOf") as date,
          d.symbol,
          ds.name,
          ds."sectorId" as sector_id,
          d."closeUsd" as close_usd,
          d."ret1dPct" as ret_1d_pct,
          NULL as ret_7d_pct,
          s."turnoverUsd" as turnover_usd,
          s.volume as volume_usd,
          s."mcapUsd" as mcap_usd,
          t.rv20,
          t.ema20,
          t.ema50,
          t.ema200,
          t.rsi14,
          t."macdHist" as macd_hist,
          t."bbWidth" as bb_width,
          t.atr14,
          t."vwapSession" as vwap
        FROM fact_us_stock_daily d
        LEFT JOIN dim_us_stock ds ON d.symbol = ds.symbol
        LEFT JOIN fact_us_stock_snapshot s ON DATE(d."asOf") = DATE(s."asOf") AND d.symbol = s.symbol
        LEFT JOIN fact_us_stock_technical t ON DATE(d."asOf") = DATE(t."asOf") AND d.symbol = t.symbol AND t.interval = '1d'
        WHERE DATE(d."asOf") = DATE($1::date) AND d.symbol IN (${symbolsStr})
        ORDER BY s."mcapUsd" DESC
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date);
      return result;
    } catch (error) {
      console.error('❌ 获取核心美股数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取美股行业板块数据
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @param {number} limit - 返回数量限制
   * @returns {Array} 行业板块数据
   */
  async getUSSectorData(date, limit = 10) {
    try {
      const query = `
        SELECT 
          DATE(m."asOf") as date,
          m."etfTicker" as ticker,
          m."sectorId" as sector_id,
          s."sectorName" as sector_name,
          m."sectorReturnCapw24h" as ret_1d_pct,
          m."sectorTurnoverUsd1d" as turnover_usd,
          m."fundFlowUsd" as fund_flow_usd,
          m."sectorFlowProxyPct20m" as flow_proxy_pct,
          (m."sectorAdvancers" + m."sectorDecliners") as sample_size
        FROM fact_us_market_overview m
        LEFT JOIN dim_us_sector s ON m."sectorId" = s."sectorId"
        WHERE DATE(m."asOf") = DATE($1::date) AND m."sectorId" IS NOT NULL
        ORDER BY ABS(m."sectorReturnCapw24h") DESC
        LIMIT $2
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date, limit);
      return result;
    } catch (error) {
      console.error('❌ 获取美股行业板块数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取美股涨幅榜
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @param {number} limit - 返回数量
   * @param {number} minMcapUsd - 最小市值
   * @param {number} minTurnoverUsd - 最小成交额
   * @returns {Array} 涨幅榜数据
   */
  async getUSTopGainers(date, limit = 10, minMcapUsd = 2000000000, minTurnoverUsd = 50000000) {
    try {
      const query = `
        SELECT 
          DATE(d."asOf") as date,
          d.symbol,
          ds.name,
          ds."sectorId" as sector_id,
          d."closeUsd" as close_usd,
          d."ret1dPct" as ret_1d_pct,
          NULL as ret_7d_pct,
          s."turnoverUsd" as turnover_usd,
          s.volume as volume_usd,
          s."mcapUsd" as mcap_usd,
          t.rv20
        FROM fact_us_stock_daily d
        LEFT JOIN dim_us_stock ds ON d.symbol = ds.symbol
        LEFT JOIN fact_us_stock_snapshot s ON DATE(d."asOf") = DATE(s."asOf") AND d.symbol = s.symbol
        LEFT JOIN fact_us_stock_technical t ON DATE(d."asOf") = DATE(t."asOf") AND d.symbol = t.symbol AND t.interval = '1d'
        WHERE DATE(d."asOf") = DATE($1::date) 
          AND s."mcapUsd" >= $2 
          AND s."turnoverUsd" >= $3
          AND d."ret1dPct" > 0
        ORDER BY d."ret1dPct" DESC
        LIMIT $4
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date, minMcapUsd, minTurnoverUsd, limit);
      return result;
    } catch (error) {
      console.error('❌ 获取美股涨幅榜失败:', error);
      throw error;
    }
  }

  /**
   * 获取美股跌幅榜
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @param {number} limit - 返回数量
   * @param {number} minMcapUsd - 最小市值
   * @param {number} minTurnoverUsd - 最小成交额
   * @returns {Array} 跌幅榜数据
   */
  async getUSTopLosers(date, limit = 10, minMcapUsd = 2000000000, minTurnoverUsd = 50000000) {
    try {
      const query = `
        SELECT 
          DATE(d."asOf") as date,
          d.symbol,
          ds.name,
          ds."sectorId" as sector_id,
          d."closeUsd" as close_usd,
          d."ret1dPct" as ret_1d_pct,
          NULL as ret_7d_pct,
          s."turnoverUsd" as turnover_usd,
          s.volume as volume_usd,
          s."mcapUsd" as mcap_usd,
          t.rv20
        FROM fact_us_stock_daily d
        LEFT JOIN dim_us_stock ds ON d.symbol = ds.symbol
        LEFT JOIN fact_us_stock_snapshot s ON DATE(d."asOf") = DATE(s."asOf") AND d.symbol = s.symbol
        LEFT JOIN fact_us_stock_technical t ON DATE(d."asOf") = DATE(t."asOf") AND d.symbol = t.symbol AND t.interval = '1d'
        WHERE DATE(d."asOf") = DATE($1::date) 
          AND s."mcapUsd" >= $2 
          AND s."turnoverUsd" >= $3
          AND d."ret1dPct" < 0
        ORDER BY d."ret1dPct" ASC
        LIMIT $4
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date, minMcapUsd, minTurnoverUsd, limit);
      return result;
    } catch (error) {
      console.error('❌ 获取美股跌幅榜失败:', error);
      throw error;
    }
  }

  /**
   * 获取美股技术指标数据
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @param {Array} symbols - 股票代码列表
   * @returns {Array} 技术指标数据
   */
  async getUSTechnicalIndicators(date, symbols) {
    try {
      const symbolsStr = symbols.map(s => `'${s}'`).join(',');
      
      const query = `
        SELECT 
          DATE("asOf") as date,
          symbol,
          ema20,
          ema50,
          ema200,
          rsi14,
          "macdHist" as macd_hist,
          "bbWidth" as bb_width,
          atr14,
          "vwapSession" as vwap
        FROM fact_us_stock_technical 
        WHERE DATE("asOf") = DATE($1::date) AND symbol IN (${symbolsStr}) AND interval = '1d'
        ORDER BY symbol
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date);
      return result;
    } catch (error) {
      console.error('❌ 获取美股技术指标数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取美股市场统计数据
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @param {number} minMcapUsd - 最小市值过滤
   * @returns {Object} 市场统计数据
   */
  async getUSMarketStats(date, minMcapUsd = 1000000000) {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_stocks,
          AVG(d."ret1dPct") as avg_return,
          STDDEV(d."ret1dPct") as return_volatility,
          SUM(s."turnoverUsd") as total_turnover,
          SUM(s."mcapUsd") as total_market_cap,
          COUNT(CASE WHEN d."ret1dPct" > 0 THEN 1 END) as gainers,
          COUNT(CASE WHEN d."ret1dPct" < 0 THEN 1 END) as losers
        FROM fact_us_stock_daily d
        LEFT JOIN fact_us_stock_snapshot s ON DATE(d."asOf") = DATE(s."asOf") AND d.symbol = s.symbol
        WHERE DATE(d."asOf") = DATE($1::date) AND s."mcapUsd" >= $2
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date, minMcapUsd);
      return result[0];
    } catch (error) {
      console.error('❌ 获取美股市场统计数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取历史对比数据
   * @param {string} currentDate - 当前日期
   * @param {number} daysBefore - 对比天数
   * @returns {Object} 历史对比数据
   */
  async getHistoricalComparison(currentDate, daysBefore = 7) {
    try {
      const query = `
        SELECT 
          DATE("asOf") as date,
          "indexCode" as index_code,
          last as last_price,
          "chgIntradayPct" as chg_intraday_pct,
          "turnoverUsd" as total_turnover_usd
        FROM fact_us_market_overview 
        WHERE DATE("asOf") <= DATE($1::date)
        ORDER BY "asOf" DESC
        LIMIT $2
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, currentDate, daysBefore + 1);
      return result;
    } catch (error) {
      console.error('❌ 获取历史对比数据失败:', error);
      throw error;
    }
  }

  // ==================== Redis 操作方法 ====================

  /**
   * 从Redis获取实时数据
   * @param {string} key - Redis键
   * @returns {Object} Redis数据
   */
  async getRedisData(key) {
    try {
      if (!this.redis) {
        console.warn('⚠️ Redis连接未初始化');
        return null;
      }

      const data = await this.redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('❌ 获取Redis数据失败:', error);
      return null;
    }
  }

  /**
   * 向Redis设置数据
   * @param {string} key - Redis键
   * @param {Object} data - 数据
   * @param {number} ttl - 过期时间（秒）
   */
  async setRedisData(key, data, ttl = 3600) {
    try {
      if (!this.redis) {
        console.warn('⚠️ Redis连接未初始化');
        return;
      }

      await this.redis.setEx(key, ttl, JSON.stringify(data));
    } catch (error) {
      console.error('❌ 设置Redis数据失败:', error);
    }
  }

  // ==================== 分析方法 ====================

  /**
   * 执行完整的每日分析
   * @param {string} asOfDate - 分析日期 (YYYY-MM-DD)
   * @returns {Object} 完整的分析结果
   */
  async performDailyAnalysis(asOfDate) {
    try {
      console.log(`🔍 开始执行美股 ${asOfDate} 的每日分析...`);

      // Step 1: 加载所有必要数据
      const [
        marketOverview,
        coreStocksData,
        sectorData,
        topGainers,
        topLosers,
        technicalIndicators,
        marketStats
      ] = await Promise.all([
        this.getUSIndexOverview(asOfDate),
        this.getCoreUSStocksData(asOfDate, this.config.coreSymbols),
        this.getUSSectorData(asOfDate, this.config.focusSectors),
        this.getUSTopGainers(asOfDate, this.config.topNGainers, this.config.minMcapUsd, this.config.minTurnoverUsd),
        this.getUSTopLosers(asOfDate, this.config.topNLosers, this.config.minMcapUsd, this.config.minTurnoverUsd),
        this.getUSTechnicalIndicators(asOfDate, this.config.coreSymbols),
        this.getUSMarketStats(asOfDate, this.config.minMcapUsd)
      ]);

      // Step 2: 执行各项分析
      const analysisResults = {
        date: asOfDate,
        marketOverview: this.analyzeMarketOverview(marketOverview),
        coreStocks: this.analyzeCoreStocks(coreStocksData),
        sectorData: this.analyzeSectorData(sectorData),
        topGainers: this.analyzeTopGainers(topGainers),
        topLosers: this.analyzeTopLosers(topLosers),
        technicalIndicators: this.analyzeTechnicalIndicators(technicalIndicators),
        marketStats: this.analyzeMarketStats(marketStats),
        riskAnalysis: this.analyzeRisks(marketOverview, coreStocksData, technicalIndicators),
        fundFlowAnalysis: this.analyzeFundFlow(sectorData)
      };

      console.log('✅ 美股每日分析完成');
      return analysisResults;

    } catch (error) {
      console.error('❌ 美股每日分析失败:', error);
      throw error;
    }
  }

  /**
   * 分析市场总览（四大指数 + VIX）
   * @param {Object} marketData - 市场指数数据
   * @returns {Object} 市场总览分析结果
   */
  analyzeMarketOverview(marketData) {
    if (!marketData) {
      return {
        status: 'no_data',
        message: '市场指数数据缺失'
      };
    }

    const analysis = {
      indices: {
        spx: {
          value: marketData.spx,
          analysis: this.getIndexAnalysis('SPX', marketData.spx)
        },
        ndx: {
          value: marketData.ndx,
          analysis: this.getIndexAnalysis('NDX', marketData.ndx)
        },
        dji: {
          value: marketData.dji,
          analysis: this.getIndexAnalysis('DJI', marketData.dji)
        },
        rut: {
          value: marketData.rut,
          analysis: this.getIndexAnalysis('RUT', marketData.rut)
        }
      },
      vix: {
        value: marketData.vix,
        level: this.getVIXLevel(marketData.vix),
        analysis: this.getVIXAnalysis(marketData.vix)
      },
      marketBreadth: {
        advancers: marketData.advancers,
        decliners: marketData.decliners,
        advDecRatio: marketData.advancers / (marketData.decliners || 1),
        analysis: this.getMarketBreadthAnalysis(marketData.advancers, marketData.decliners)
      },
      extremes: {
        newHigh52w: marketData.new_high_52w,
        newLow52w: marketData.new_low_52w,
        analysis: this.getExtremesAnalysis(marketData.new_high_52w, marketData.new_low_52w)
      },
      turnover: {
        totalTurnoverUsd: marketData.total_turnover_usd,
        analysis: this.getTurnoverAnalysis(marketData.total_turnover_usd)
      }
    };

    return analysis;
  }

  /**
   * 分析核心股票
   * @param {Array} coreStocksData - 核心股票数据
   * @returns {Object} 核心股票分析结果
   */
  analyzeCoreStocks(coreStocksData) {
    if (!coreStocksData || coreStocksData.length === 0) {
      return {
        status: 'no_data',
        message: '核心股票数据缺失'
      };
    }

    const analysis = {
      summary: {
        totalStocks: coreStocksData.length,
        gainers: coreStocksData.filter(stock => stock.ret_1d_pct > 0).length,
        losers: coreStocksData.filter(stock => stock.ret_1d_pct < 0).length,
        avgReturn: this.calculateAverage(coreStocksData.map(s => s.ret_1d_pct))
      },
      stocks: coreStocksData.map(stock => ({
        symbol: stock.symbol,
        name: stock.name,
        price: stock.close_usd,
        return1d: stock.ret_1d_pct,
        return7d: stock.ret_7d_pct,
        mcap: stock.mcap_usd,
        turnover: stock.turnover_usd,
        volatility: stock.rv20,
        technicalAnalysis: this.analyzeTechnicalForStock(stock),
        riskLevel: this.assessStockRisk(stock)
      }))
    };

    return analysis;
  }

  /**
   * 分析行业板块
   * @param {Array} sectorData - 行业板块数据
   * @returns {Object} 行业板块分析结果
   */
  analyzeSectorData(sectorData) {
    if (!sectorData || sectorData.length === 0) {
      return {
        status: 'no_data',
        message: '行业板块数据缺失'
      };
    }

    const analysis = {
      summary: {
        totalSectors: sectorData.length,
        gainingSectors: sectorData.filter(sector => sector.ret_1d_pct > 0).length,
        losingSectors: sectorData.filter(sector => sector.ret_1d_pct < 0).length,
        avgReturn: this.calculateAverage(sectorData.map(s => s.ret_1d_pct))
      },
      sectors: sectorData.map(sector => ({
        ticker: sector.ticker,
        sectorName: sector.sector_name,
        return1d: sector.ret_1d_pct,
        turnover: sector.turnover_usd,
        fundFlow: sector.fund_flow_usd,
        flowProxy: sector.flow_proxy_pct,
        sampleSize: sector.sample_size,
        analysis: this.getSectorAnalysis(sector)
      }))
    };

    return analysis;
  }

  /**
   * 分析涨幅榜
   * @param {Array} topGainers - 涨幅榜数据
   * @returns {Object} 涨幅榜分析结果
   */
  analyzeTopGainers(topGainers) {
    if (!topGainers || topGainers.length === 0) {
      return {
        status: 'no_data',
        message: '涨幅榜数据缺失'
      };
    }

    return {
      count: topGainers.length,
      avgGain: this.calculateAverage(topGainers.map(s => s.ret_1d_pct)),
      maxGain: Math.max(...topGainers.map(s => s.ret_1d_pct)),
      stocks: topGainers.map((stock, index) => ({
        rank: index + 1,
        symbol: stock.symbol,
        name: stock.name,
        return1d: stock.ret_1d_pct,
        mcap: stock.mcap_usd,
        turnover: stock.turnover_usd
      }))
    };
  }

  /**
   * 分析跌幅榜
   * @param {Array} topLosers - 跌幅榜数据
   * @returns {Object} 跌幅榜分析结果
   */
  analyzeTopLosers(topLosers) {
    if (!topLosers || topLosers.length === 0) {
      return {
        status: 'no_data',
        message: '跌幅榜数据缺失'
      };
    }

    return {
      count: topLosers.length,
      avgLoss: this.calculateAverage(topLosers.map(s => s.ret_1d_pct)),
      maxLoss: Math.min(...topLosers.map(s => s.ret_1d_pct)),
      stocks: topLosers.map((stock, index) => ({
        rank: index + 1,
        symbol: stock.symbol,
        name: stock.name,
        return1d: stock.ret_1d_pct,
        mcap: stock.mcap_usd,
        turnover: stock.turnover_usd
      }))
    };
  }

  /**
   * 分析技术指标
   * @param {Array} technicalData - 技术指标数据
   * @returns {Object} 技术指标分析结果
   */
  analyzeTechnicalIndicators(technicalData) {
    if (!technicalData || technicalData.length === 0) {
      return {
        status: 'no_data',
        message: '技术指标数据缺失'
      };
    }

    return {
      summary: {
        overboughtCount: technicalData.filter(t => t.rsi14 > 70).length,
        oversoldCount: technicalData.filter(t => t.rsi14 < 30).length,
        bullishTrendCount: technicalData.filter(t => t.ema20 > t.ema50 && t.ema50 > t.ema200).length
      },
      indicators: technicalData.map(tech => ({
        symbol: tech.symbol,
        ema20: tech.ema20,
        ema50: tech.ema50,
        ema200: tech.ema200,
        rsi14: tech.rsi14,
        macdHist: tech.macd_hist,
        bbWidth: tech.bb_width,
        atr14: tech.atr14,
        vwap: tech.vwap,
        signals: this.getTechnicalSignals(tech)
      }))
    };
  }

  /**
   * 分析市场统计
   * @param {Object} marketStats - 市场统计数据
   * @returns {Object} 市场统计分析结果
   */
  analyzeMarketStats(marketStats) {
    if (!marketStats) {
      return {
        status: 'no_data',
        message: '市场统计数据缺失'
      };
    }

    return {
      totalStocks: parseInt(marketStats.total_stocks),
      gainersCount: parseInt(marketStats.gainers),
      losersCount: parseInt(marketStats.losers),
      avgReturn: parseFloat(marketStats.avg_return),
      totalTurnover: parseFloat(marketStats.total_turnover),
      totalMcap: parseFloat(marketStats.total_market_cap),
      marketSentiment: this.getMarketSentiment(marketStats)
    };
  }

  /**
   * 风险分析
   * @param {Object} marketData - 市场数据
   * @param {Array} coreStocksData - 核心股票数据
   * @param {Array} technicalData - 技术指标数据
   * @returns {Object} 风险分析结果
   */
  analyzeRisks(marketData, coreStocksData, technicalData) {
    const risks = [];

    // VIX 风险检查
    if (marketData && marketData.vix > 25) {
      risks.push({
        type: 'volatility',
        level: 'high',
        description: `VIX指数达到${marketData.vix.toFixed(2)}，市场恐慌情绪升温`
      });
    }

    // RSI 过热检查
    if (technicalData) {
      const overboughtStocks = technicalData.filter(t => t.rsi14 > 70);
      if (overboughtStocks.length > 3) {
        risks.push({
          type: 'overbought',
          level: 'medium',
          description: `${overboughtStocks.length}只核心股票RSI超过70，存在技术性回调风险`
        });
      }
    }

    // 市场广度风险
    if (marketData && marketData.advancers < marketData.decliners) {
      const ratio = marketData.advancers / marketData.decliners;
      if (ratio < 0.5) {
        risks.push({
          type: 'breadth',
          level: 'high',
          description: `市场广度恶化，上涨股票数量远少于下跌股票数量（比例：${ratio.toFixed(2)}）`
        });
      }
    }

    // 资金集中度风险
    if (coreStocksData) {
      const highVolatilityStocks = coreStocksData.filter(s => s.rv20 > 0.4);
      if (highVolatilityStocks.length > 4) {
        risks.push({
          type: 'concentration',
          level: 'medium',
          description: `${highVolatilityStocks.length}只核心股票波动率超过40%，资金集中度风险上升`
        });
      }
    }

    return {
      riskCount: risks.length,
      riskLevel: this.getOverallRiskLevel(risks),
      risks: risks
    };
  }

  /**
   * 资金流分析
   * @param {Array} sectorData - 行业板块数据
   * @returns {Object} 资金流分析结果
   */
  analyzeFundFlow(sectorData) {
    if (!sectorData || sectorData.length === 0) {
      return {
        status: 'no_data',
        message: '资金流数据缺失'
      };
    }

    const inflowSectors = sectorData.filter(s => s.fund_flow_usd > 0 || s.flow_proxy_pct > 0);
    const outflowSectors = sectorData.filter(s => s.fund_flow_usd < 0 || s.flow_proxy_pct < 0);

    return {
      inflowCount: inflowSectors.length,
      outflowCount: outflowSectors.length,
      netFlow: sectorData.reduce((sum, s) => sum + (s.fund_flow_usd || 0), 0),
      topInflowSectors: inflowSectors.slice(0, 3),
      topOutflowSectors: outflowSectors.slice(0, 3),
      analysis: this.getFundFlowAnalysis(inflowSectors, outflowSectors)
    };
  }

  // ==================== 辅助分析方法 ====================

  getIndexAnalysis(indexName, value) {
    return `${indexName}当前值为${value}`;
  }

  getVIXLevel(vix) {
    if (vix < 15) return 'low';
    if (vix < 25) return 'normal';
    if (vix < 35) return 'elevated';
    return 'high';
  }

  getVIXAnalysis(vix) {
    const level = this.getVIXLevel(vix);
    const levelMap = {
      'low': '市场情绪平稳',
      'normal': '市场情绪正常',
      'elevated': '市场情绪紧张',
      'high': '市场恐慌情绪严重'
    };
    return levelMap[level];
  }

  getMarketBreadthAnalysis(advancers, decliners) {
    const ratio = advancers / (decliners || 1);
    if (ratio > 2) return '市场广度良好，多数股票上涨';
    if (ratio > 1) return '市场广度中性偏好';
    if (ratio > 0.5) return '市场广度中性偏弱';
    return '市场广度恶化，多数股票下跌';
  }

  getExtremesAnalysis(newHigh, newLow) {
    if (newHigh > newLow * 2) return '创新高股票数量显著超过创新低，市场情绪积极';
    if (newHigh > newLow) return '创新高股票数量略超过创新低';
    if (newLow > newHigh * 2) return '创新低股票数量显著超过创新高，市场情绪悲观';
    return '创新高与创新低股票数量相当';
  }

  getTurnoverAnalysis(turnover) {
    return `总成交额为${(turnover / 1e9).toFixed(2)}十亿美元`;
  }

  analyzeTechnicalForStock(stock) {
    const signals = [];
    
    if (stock.ema20 > stock.ema50 && stock.ema50 > stock.ema200) {
      signals.push('多头排列');
    }
    
    if (stock.rsi14 > 70) {
      signals.push('RSI超买');
    } else if (stock.rsi14 < 30) {
      signals.push('RSI超卖');
    }
    
    return signals.join(', ') || '中性';
  }

  assessStockRisk(stock) {
    let riskScore = 0;
    
    if (stock.rv20 > 0.4) riskScore += 2;
    if (stock.rsi14 > 70 || stock.rsi14 < 30) riskScore += 1;
    if (Math.abs(stock.ret_1d_pct) > 5) riskScore += 1;
    
    if (riskScore >= 3) return 'high';
    if (riskScore >= 2) return 'medium';
    return 'low';
  }

  getSectorAnalysis(sector) {
    const analysis = [];
    
    if (Math.abs(sector.ret_1d_pct) > 2) {
      analysis.push('波动较大');
    }
    
    if (sector.fund_flow_usd > 0) {
      analysis.push('资金净流入');
    } else if (sector.fund_flow_usd < 0) {
      analysis.push('资金净流出');
    }
    
    return analysis.join(', ') || '表现平稳';
  }

  getTechnicalSignals(tech) {
    const signals = [];
    
    if (tech.rsi14 > 70) signals.push('RSI超买');
    if (tech.rsi14 < 30) signals.push('RSI超卖');
    if (tech.macd_hist > 0) signals.push('MACD金叉');
    if (tech.macd_hist < 0) signals.push('MACD死叉');
    
    return signals;
  }

  getMarketSentiment(stats) {
    if (!stats.total_stocks || stats.total_stocks === 0) {
      return 'neutral';
    }
    
    const gainersRatio = stats.gainers / stats.total_stocks;
    
    if (gainersRatio > 0.6) return 'bullish';
    if (gainersRatio > 0.4) return 'neutral';
    return 'bearish';
  }

  getOverallRiskLevel(risks) {
    const highRisks = risks.filter(r => r.level === 'high').length;
    const mediumRisks = risks.filter(r => r.level === 'medium').length;
    
    if (highRisks > 0) return 'high';
    if (mediumRisks > 2) return 'medium';
    return 'low';
  }

  getFundFlowAnalysis(inflowSectors, outflowSectors) {
    if (inflowSectors.length > outflowSectors.length) {
      return '整体资金流入，市场情绪积极';
    } else if (outflowSectors.length > inflowSectors.length) {
      return '整体资金流出，市场情绪谨慎';
    }
    return '资金流动平衡';
  }

  calculateAverage(numbers) {
    if (!numbers || numbers.length === 0) return 0;
    return numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
  }
}

export { USStockService };