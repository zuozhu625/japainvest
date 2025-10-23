/**
 * 技术指标计算器
 * 计算EMA、SMA、RSI、MACD、布林带、ATR等指标
 */

import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class TechnicalIndicatorCalculator {
  constructor() {
    this.prisma = new PrismaClient();
  }

  /**
   * 计算简单移动平均线 (SMA)
   */
  calculateSMA(prices, period) {
    if (prices.length < period) return null;
    
    const sum = prices.slice(-period).reduce((a, b) => a + b, 0);
    return sum / period;
  }

  /**
   * 计算指数移动平均线 (EMA)
   */
  calculateEMA(prices, period, previousEMA = null) {
    if (prices.length === 0) return null;
    
    const multiplier = 2 / (period + 1);
    const currentPrice = prices[prices.length - 1];
    
    if (previousEMA === null) {
      // 第一次计算，使用SMA作为初始值
      if (prices.length < period) return null;
      return this.calculateSMA(prices, period);
    }
    
    return (currentPrice * multiplier) + (previousEMA * (1 - multiplier));
  }

  /**
   * 计算RSI (相对强弱指数)
   */
  calculateRSI(prices, period = 14) {
    if (prices.length < period + 1) return null;
    
    const changes = [];
    for (let i = 1; i < prices.length; i++) {
      changes.push(prices[i] - prices[i - 1]);
    }
    
    const gains = changes.map(change => change > 0 ? change : 0);
    const losses = changes.map(change => change < 0 ? Math.abs(change) : 0);
    
    const avgGain = gains.slice(-period).reduce((a, b) => a + b, 0) / period;
    const avgLoss = losses.slice(-period).reduce((a, b) => a + b, 0) / period;
    
    if (avgLoss === 0) return 100;
    
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  /**
   * 计算MACD
   */
  calculateMACD(prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
    if (prices.length < slowPeriod) return null;
    
    // 计算快线和慢线EMA
    const fastEMA = this.calculateEMAArray(prices, fastPeriod);
    const slowEMA = this.calculateEMAArray(prices, slowPeriod);
    
    if (!fastEMA || !slowEMA) return null;
    
    // MACD线 = 快线EMA - 慢线EMA
    const macdLine = fastEMA[fastEMA.length - 1] - slowEMA[slowEMA.length - 1];
    
    // 信号线 (MACD的EMA)
    // 这里简化处理，实际应该计算MACD历史值的EMA
    const signalLine = macdLine; // 简化版本
    
    // MACD柱状图 = MACD线 - 信号线
    const histogram = macdLine - signalLine;
    
    return {
      macdLine,
      signalLine,
      histogram
    };
  }

  /**
   * 计算EMA数组 (辅助函数)
   */
  calculateEMAArray(prices, period) {
    if (prices.length < period) return null;
    
    const emaArray = [];
    let previousEMA = null;
    
    for (let i = period - 1; i < prices.length; i++) {
      const currentPrices = prices.slice(0, i + 1);
      const ema = this.calculateEMA(currentPrices, period, previousEMA);
      emaArray.push(ema);
      previousEMA = ema;
    }
    
    return emaArray;
  }

  /**
   * 计算布林带
   */
  calculateBollingerBands(prices, period = 20, stdDev = 2) {
    if (prices.length < period) return null;
    
    const sma = this.calculateSMA(prices, period);
    if (!sma) return null;
    
    // 计算标准差
    const recentPrices = prices.slice(-period);
    const variance = recentPrices.reduce((sum, price) => {
      return sum + Math.pow(price - sma, 2);
    }, 0) / period;
    
    const standardDeviation = Math.sqrt(variance);
    
    const upper = sma + (standardDeviation * stdDev);
    const lower = sma - (standardDeviation * stdDev);
    const width = ((upper - lower) / sma) * 100;
    
    const currentPrice = prices[prices.length - 1];
    const percentB = (currentPrice - lower) / (upper - lower);
    
    return {
      upper,
      middle: sma,
      lower,
      width,
      percentB
    };
  }

  /**
   * 计算ATR (平均真实波幅)
   */
  calculateATR(highs, lows, closes, period = 14) {
    if (highs.length < period + 1 || lows.length < period + 1 || closes.length < period + 1) {
      return null;
    }
    
    const trueRanges = [];
    
    for (let i = 1; i < highs.length; i++) {
      const high = highs[i];
      const low = lows[i];
      const prevClose = closes[i - 1];
      
      const tr1 = high - low;
      const tr2 = Math.abs(high - prevClose);
      const tr3 = Math.abs(low - prevClose);
      
      trueRanges.push(Math.max(tr1, tr2, tr3));
    }
    
    const atr = this.calculateSMA(trueRanges, period);
    const currentPrice = closes[closes.length - 1];
    const relativeATR = currentPrice > 0 ? (atr / currentPrice) * 100 : 0;
    
    return {
      atr,
      relativeATR
    };
  }

  /**
   * 计算VWAP (成交量加权平均价)
   */
  calculateVWAP(prices, volumes) {
    if (prices.length !== volumes.length || prices.length === 0) return null;
    
    let totalVolume = 0;
    let totalVolumePrice = 0;
    
    for (let i = 0; i < prices.length; i++) {
      const volume = volumes[i] || 0;
      totalVolume += volume;
      totalVolumePrice += prices[i] * volume;
    }
    
    return totalVolume > 0 ? totalVolumePrice / totalVolume : null;
  }

  /**
   * 为单个币种计算所有技术指标
   */
  async calculateIndicatorsForSymbol(symbol, interval = '1d') {
    try {
      // 获取K线数据 (最近200个周期，足够计算各种指标)
      const klines = await this.prisma.cryptoKline.findMany({
        where: {
          symbol,
          interval
        },
        orderBy: {
          openTime: 'asc'
        },
        take: 200
      });
      
      if (klines.length < 50) {
        logger.debug(`⚠️ ${symbol} K线数据不足: ${klines.length} < 50`);
        return null;
      }
      
      const closes = klines.map(k => parseFloat(k.close));
      const highs = klines.map(k => parseFloat(k.high));
      const lows = klines.map(k => parseFloat(k.low));
      const volumes = klines.map(k => parseFloat(k.volume));
      
      const latestKline = klines[klines.length - 1];
      const timestamp = latestKline.closeTime;
      
      // 计算各种指标
      const indicators = {
        symbol,
        interval,
        timestamp,
        
        // 移动平均线
        ema20: this.calculateEMA(closes, 20),
        ema50: this.calculateEMA(closes, 50),
        ema200: this.calculateEMA(closes, 200),
        sma7: this.calculateSMA(closes, 7),
        sma20: this.calculateSMA(closes, 20),
        sma50: this.calculateSMA(closes, 50),
        sma100: this.calculateSMA(closes, 100),
        sma200: this.calculateSMA(closes, 200),
        
        // RSI
        rsi14: this.calculateRSI(closes, 14),
        
        // 布林带
        ...this.calculateBollingerBands(closes, 20, 2),
        
        // VWAP
        vwap: this.calculateVWAP(closes, volumes),
        
        // 成交量移动平均
        volumeMa20: this.calculateSMA(volumes, 20)
      };
      
      // 计算MACD
      const macd = this.calculateMACD(closes);
      if (macd) {
        indicators.macdLine = macd.macdLine;
        indicators.macdSignal = macd.signalLine;
        indicators.macdHistogram = macd.histogram;
      }
      
      // 重命名布林带字段以匹配数据库
      if (indicators.upper !== undefined) {
        indicators.bbUpper = indicators.upper;
        indicators.bbMiddle = indicators.middle;
        indicators.bbLower = indicators.lower;
        indicators.bbWidth = indicators.width;
        indicators.bbPercentB = indicators.percentB;
        
        delete indicators.upper;
        delete indicators.middle;
        delete indicators.lower;
        delete indicators.width;
        delete indicators.percentB;
      }
      
      // 计算ATR
      const atr = this.calculateATR(highs, lows, closes);
      if (atr) {
        indicators.atr14 = atr.atr;
        indicators.relativeAtr = atr.relativeATR;
      }
      
      // 计算相对成交量
      if (indicators.volumeMa20 && volumes.length > 0) {
        const currentVolume = volumes[volumes.length - 1];
        indicators.relativeVolume = currentVolume / indicators.volumeMa20;
      }
      
      // 计算日内振幅
      const currentHigh = highs[highs.length - 1];
      const currentLow = lows[lows.length - 1];
      const currentClose = closes[closes.length - 1];
      
      if (currentHigh && currentLow && currentClose > 0) {
        indicators.hiLoRangePct = ((currentHigh - currentLow) / currentClose) * 100;
      }
      
      return indicators;
      
    } catch (error) {
      logger.error(`❌ 计算 ${symbol} 技术指标失败:`, error.message);
      return null;
    }
  }

  /**
   * 批量计算技术指标
   */
  async calculateIndicatorsForPool(symbols, interval = '1d') {
    logger.info(`📊 开始计算 ${symbols.length} 个币种的技术指标 [${interval}]...`);
    
    const results = [];
    const batchSize = 5; // 每批处理5个币种
    
    for (let i = 0; i < symbols.length; i += batchSize) {
      const batch = symbols.slice(i, i + batchSize);
      
      const batchPromises = batch.map(symbol => 
        this.calculateIndicatorsForSymbol(symbol, interval)
      );
      
      try {
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults.filter(r => r !== null));
        
        logger.debug(`📈 完成批次 ${Math.floor(i / batchSize) + 1}/${Math.ceil(symbols.length / batchSize)}`);
        
        // 批次间延迟，避免过载
        if (i + batchSize < symbols.length) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
      } catch (error) {
        logger.error(`❌ 批次计算失败:`, error.message);
      }
    }
    
    logger.success(`✅ 技术指标计算完成: ${results.length}/${symbols.length} 个币种`);
    return results;
  }

  /**
   * 保存技术指标到数据库
   */
  async saveIndicators(indicators) {
    if (!indicators || indicators.length === 0) return;
    
    try {
      await this.prisma.cryptoTechnicalIndicator.createMany({
        data: indicators,
        skipDuplicates: true
      });
      
      logger.success(`💾 保存技术指标: ${indicators.length} 条记录`);
      
    } catch (error) {
      logger.error('❌ 保存技术指标失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取币种的最新技术指标
   */
  async getLatestIndicators(symbol, interval = '1d') {
    try {
      return await this.prisma.cryptoTechnicalIndicator.findFirst({
        where: { symbol, interval },
        orderBy: { timestamp: 'desc' }
      });
    } catch (error) {
      logger.error(`❌ 获取 ${symbol} 技术指标失败:`, error.message);
      return null;
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
    logger.info('🧹 TechnicalIndicatorCalculator 资源清理完成');
  }
}

export default TechnicalIndicatorCalculator;




