/**
 * 基础股票数据服务类
 * 所有市场服务的基类，提供通用功能
 */

import { PrismaClient } from '@prisma/client';
import logger from '../../logger.js';
import { getMarketConfig, getMarketInfo } from '../../config/index.js';
import { TECHNICAL_PARAMS, HEAT_SCORE_WEIGHTS } from '../../config/base.js';

class BaseStockService {
  constructor(market) {
    this.market = market.toUpperCase();
    this.prisma = new PrismaClient();
    this.config = getMarketConfig(this.market);
    this.marketInfo = getMarketInfo(this.market);
    
    // 请求控制
    this.lastRequestTime = 0;
    this.requestCount = 0;
    this.activeRequests = 0;
    this.maxConcurrentRequests = 3;
  }

  /**
   * 速率限制控制
   */
  async rateLimit(interval = 2000) {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < interval) {
      const waitTime = interval - timeSinceLastRequest;
      logger.info(`⏳ [${this.market}] 速率限制等待: ${waitTime}ms`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * 并发控制
   */
  async acquireSlot() {
    while (this.activeRequests >= this.maxConcurrentRequests) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    this.activeRequests++;
  }

  releaseSlot() {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
  }

  /**
   * 获取市场观察股票池
   */
  getWatchlist() {
    return this.config.watchlist;
  }

  /**
   * 获取市场主要指数
   */
  getIndices() {
    return this.config.indices;
  }

  /**
   * 获取市场板块信息
   */
  getSectors() {
    return this.config.sectors;
  }

  /**
   * 保存股票快照数据
   */
  async saveStockSnapshot(data) {
    const asOf = new Date();
    
    // 计算热度评分
    const heatScore = this.calculateHeatScore(data.meta);
    
    const snapshot = {
      market: this.market,
      symbol: data.symbol,
      asOf,
      last: data.meta.currentPrice,
      chgIntradayPct: data.meta.chgIntradayPct,
      chg24hPct: data.meta.chgIntradayPct,
      gapPct: 0, // 需要前一交易日收盘价计算
      turnoverUsd: data.meta.volume * data.meta.currentPrice,
      volume: data.meta.volume,
      relativeVolume: 1.0, // 需要历史数据计算
      hiLoRangePct: data.meta.hiLoRangePct,
      mcapUsd: data.meta.marketCap,
      sharesOutstanding: data.meta.sharesOutstanding,
      heatScore,
      sourceId: data.sourceId || 'unknown'
    };

    await this.prisma.factStockSnapshot.upsert({
      where: {
        market_symbol_asOf: {
          market: this.market,
          symbol: data.symbol,
          asOf
        }
      },
      update: snapshot,
      create: snapshot
    });
  }

  /**
   * 保存K线数据
   */
  async saveStockKlines(data, interval) {
    const klineRecords = data.klines.map(kline => ({
      market: this.market,
      symbol: data.symbol,
      interval,
      tsOpen: kline.tsOpen,
      open: kline.open,
      high: kline.high,
      low: kline.low,
      close: kline.close,
      volume: kline.volume,
      turnoverUsd: kline.volume * kline.close,
      sourceId: data.sourceId || 'unknown'
    }));

    if (klineRecords.length > 0) {
      await this.prisma.factStockKline.createMany({
        data: klineRecords,
        skipDuplicates: true
      });
      
      logger.info(`💾 [${this.market}] 保存K线数据 [${data.symbol}]: ${klineRecords.length} 条`);
    }
  }

  /**
   * 计算并保存技术指标
   */
  async calculateAndSaveTechnicals(data) {
    if (data.klines.length < 20) return; // 数据不足

    const closes = data.klines.map(k => k.close);
    const volumes = data.klines.map(k => k.volume);
    const asOf = new Date();

    // 计算各种技术指标
    const technicals = {
      market: this.market,
      symbol: data.symbol,
      asOf,
      interval: '5m',
      ema20: this.calculateEMA(closes, 20),
      ema50: this.calculateEMA(closes, 50),
      sma50: this.calculateSMA(closes, 50),
      rsi14: this.calculateRSI(closes, 14),
      volMa20: this.calculateSMA(volumes, 20),
      rv20: volumes[volumes.length - 1] / this.calculateSMA(volumes, 20)
    };

    // 计算MACD
    const macd = this.calculateMACD(closes);
    technicals.macdDif = macd.dif;
    technicals.macdDea = macd.dea;
    technicals.macdHist = macd.histogram;

    // 计算布林带
    const bb = this.calculateBollingerBands(closes, 20, 2);
    technicals.bbMid = bb.middle;
    technicals.bbUpper = bb.upper;
    technicals.bbLower = bb.lower;
    technicals.bbWidth = bb.upper && bb.lower && bb.middle ? 
      ((bb.upper - bb.lower) / bb.middle) * 100 : null;

    // 计算ATR
    const atr = this.calculateATR(data.klines, 14);
    technicals.atr14 = atr;
    technicals.atrRel = atr && closes[closes.length - 1] ? 
      atr / closes[closes.length - 1] : null;

    await this.prisma.factStockTechnical.upsert({
      where: {
        market_symbol_interval_asOf: {
          market: this.market,
          symbol: data.symbol,
          interval: '5m',
          asOf
        }
      },
      update: technicals,
      create: technicals
    });
  }

  /**
   * 计算热度评分
   */
  calculateHeatScore(meta) {
    const priceChangeScore = Math.abs(meta.chgIntradayPct || 0);
    const volatilityScore = meta.hiLoRangePct || 0;
    const volumeScore = Math.min((meta.volume || 0) / 1000000, 10);
    const turnoverScore = Math.min((meta.volume * meta.currentPrice) / 100000000, 10);

    return (
      priceChangeScore * HEAT_SCORE_WEIGHTS.PRICE_CHANGE +
      volumeScore * HEAT_SCORE_WEIGHTS.RELATIVE_VOLUME +
      turnoverScore * HEAT_SCORE_WEIGHTS.TURNOVER +
      volatilityScore * HEAT_SCORE_WEIGHTS.VOLATILITY
    );
  }

  // ========== 技术指标计算方法 ==========

  calculateSMA(data, period) {
    if (data.length < period) return null;
    const slice = data.slice(-period);
    return slice.reduce((sum, val) => sum + val, 0) / period;
  }

  calculateEMA(data, period) {
    if (data.length < period) return null;
    
    const multiplier = 2 / (period + 1);
    let ema = data.slice(0, period).reduce((sum, val) => sum + val, 0) / period;
    
    for (let i = period; i < data.length; i++) {
      ema = (data[i] * multiplier) + (ema * (1 - multiplier));
    }
    
    return ema;
  }

  calculateRSI(data, period) {
    if (data.length < period + 1) return null;
    
    let gains = 0;
    let losses = 0;
    
    for (let i = 1; i <= period; i++) {
      const change = data[i] - data[i - 1];
      if (change > 0) gains += change;
      else losses -= change;
    }
    
    let avgGain = gains / period;
    let avgLoss = losses / period;
    
    for (let i = period + 1; i < data.length; i++) {
      const change = data[i] - data[i - 1];
      const gain = change > 0 ? change : 0;
      const loss = change < 0 ? -change : 0;
      
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }
    
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  calculateMACD(data, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
    if (data.length < slowPeriod) return { dif: null, dea: null, histogram: null };
    
    const emaFast = this.calculateEMA(data, fastPeriod);
    const emaSlow = this.calculateEMA(data, slowPeriod);
    
    if (!emaFast || !emaSlow) return { dif: null, dea: null, histogram: null };
    
    const dif = emaFast - emaSlow;
    const dea = dif * 0.9; // 简化处理
    const histogram = dif - dea;
    
    return { dif, dea, histogram };
  }

  calculateBollingerBands(data, period, stdDev) {
    if (data.length < period) return { upper: null, middle: null, lower: null };
    
    const sma = this.calculateSMA(data, period);
    const slice = data.slice(-period);
    
    const variance = slice.reduce((sum, val) => sum + Math.pow(val - sma, 2), 0) / period;
    const standardDeviation = Math.sqrt(variance);
    
    return {
      upper: sma + (standardDeviation * stdDev),
      middle: sma,
      lower: sma - (standardDeviation * stdDev)
    };
  }

  calculateATR(klines, period) {
    if (klines.length < period + 1) return null;
    
    const trueRanges = [];
    
    for (let i = 1; i < klines.length; i++) {
      const high = klines[i].high;
      const low = klines[i].low;
      const prevClose = klines[i - 1].close;
      
      const tr = Math.max(
        high - low,
        Math.abs(high - prevClose),
        Math.abs(low - prevClose)
      );
      
      trueRanges.push(tr);
    }
    
    return this.calculateSMA(trueRanges, period);
  }

  /**
   * 获取服务健康状态
   */
  async getHealthStatus() {
    try {
      // 检查数据库连接
      await this.prisma.$queryRaw`SELECT 1`;
      
      // 检查最近数据
      const recentData = await this.prisma.factMarketOverview.findFirst({
        where: { market: this.market },
        orderBy: { createdAt: 'desc' }
      });
      
      const lastUpdate = recentData?.createdAt;
      const dataAge = lastUpdate ? Date.now() - lastUpdate.getTime() : null;
      
      return {
        market: this.market,
        status: 'healthy',
        database: 'connected',
        lastUpdate,
        dataAgeMinutes: dataAge ? Math.floor(dataAge / 60000) : null,
        activeRequests: this.activeRequests,
        requestCount: this.requestCount
      };
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 健康检查失败:`, error);
      return {
        market: this.market,
        status: 'unhealthy',
        error: error.message,
        database: 'disconnected'
      };
    }
  }

  /**
   * 资源清理
   */
  async cleanup() {
    logger.info(`🧹 [${this.market}] BaseStockService 资源清理...`);
    try {
      await this.prisma.$disconnect();
      logger.info(`✅ [${this.market}] BaseStockService 资源清理完成`);
    } catch (error) {
      logger.error(`❌ [${this.market}] BaseStockService 资源清理失败:`, error);
    }
  }
}

export default BaseStockService;
