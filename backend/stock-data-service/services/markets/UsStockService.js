/**
 * 美股数据服务
 * 专门处理美股数据，使用独立的美股数据表
 */

import { PrismaClient } from '@prisma/client';
import EodhdService from '../data-sources/EodhdService.js';
import logger from '../../logger.js';

class UsStockService {
  constructor() {
    this.prisma = new PrismaClient();
    this.eodhdService = new EodhdService('US');
    this.market = 'US';
    this.currency = 'USD';
  }

  /**
   * 获取实时数据
   */
  async fetchRealTimeData(symbol) {
    return await this.eodhdService.fetchRealTimeData(symbol);
  }

  /**
   * 获取历史数据
   */
  async fetchHistoricalData(symbol, period = '30d', interval = 'd') {
    return await this.eodhdService.fetchHistoricalData(symbol, period, interval);
  }

  /**
   * 保存股票快照到美股专用表
   */
  async saveStockSnapshot(stockData) {
    try {
      const { symbol, meta, timestamp } = stockData;
      
      // 确保股票在维度表中存在
      await this.ensureStockExists(symbol, stockData);
      
      // 保存快照数据到美股快照表
      await this.prisma.factUsStockSnapshot.upsert({
        where: {
          symbol_asOf: {
            symbol: symbol,
            asOf: timestamp
          }
        },
        update: {
          last: meta.currentPrice,
          chgIntradayPct: meta.chgIntradayPct,
          volume: meta.volume,
          hiLoRangePct: meta.hiLoRangePct,
          mcapUsd: meta.marketCap,
          sourceId: stockData.sourceId
        },
        create: {
          symbol: symbol,
          asOf: timestamp,
          last: meta.currentPrice,
          chgIntradayPct: meta.chgIntradayPct,
          volume: meta.volume,
          hiLoRangePct: meta.hiLoRangePct,
          mcapUsd: meta.marketCap,
          sourceId: stockData.sourceId
        }
      });
      
      logger.info(`✅ [US] 股票快照已保存: ${symbol}`);
      
    } catch (error) {
      logger.error(`❌ [US] 保存股票快照失败 [${stockData.symbol}]:`, error);
      throw error;
    }
  }

  /**
   * 保存K线数据到美股专用表
   */
  async saveStockKlines(stockData, interval) {
    try {
      const { symbol, klines } = stockData;
      
      // 确保股票在维度表中存在
      await this.ensureStockExists(symbol, stockData);
      
      // 批量保存K线数据
      const klineRecords = klines.map(kline => ({
        symbol: symbol,
        interval: interval,
        tsOpen: kline.tsOpen,
        open: kline.open,
        high: kline.high,
        low: kline.low,
        close: kline.close,
        volume: kline.volume,
        turnoverUsd: kline.turnoverUsd || null,
        sourceId: stockData.sourceId
      }));
      
      // 使用批量插入，忽略重复数据
      for (const record of klineRecords) {
        await this.prisma.factUsStockKline.upsert({
          where: {
            symbol_interval_tsOpen: {
              symbol: record.symbol,
              interval: record.interval,
              tsOpen: record.tsOpen
            }
          },
          update: record,
          create: record
        });
      }
      
      logger.info(`✅ [US] K线数据已保存: ${symbol} (${klineRecords.length} 条)`);
      
    } catch (error) {
      logger.error(`❌ [US] 保存K线数据失败 [${stockData.symbol}]:`, error);
      throw error;
    }
  }

  /**
   * 计算并保存技术指标到美股专用表
   */
  async calculateAndSaveTechnicals(stockData) {
    try {
      const { symbol, klines } = stockData;
      
      if (klines.length < 20) {
        logger.warn(`⚠️ [US] K线数据不足，跳过技术指标计算: ${symbol} (${klines.length} < 20)`);
        return;
      }
      
      // 计算技术指标
      const technicals = this.calculateTechnicalIndicators(klines);
      const latestKline = klines[klines.length - 1];
      
      // 保存技术指标到美股专用表
      await this.prisma.factUsStockTechnical.upsert({
        where: {
          symbol_interval_asOf: {
            symbol: symbol,
            interval: '1d',
            asOf: latestKline.tsOpen
          }
        },
        update: {
          sma50: technicals.sma50,
          sma200: technicals.sma200,
          ema20: technicals.ema20,
          ema50: technicals.ema50,
          ema200: technicals.ema200,
          rsi14: technicals.rsi14,
          macdDif: technicals.macdLine,
          macdDea: technicals.macdSignal,
          macdHist: technicals.macdHist,
          bbUpper: technicals.bbUpper,
          bbMid: technicals.bbMiddle,
          bbLower: technicals.bbLower,
          bbWidth: technicals.bbWidth,
          atr14: technicals.atr14
        },
        create: {
          symbol: symbol,
          asOf: latestKline.tsOpen,
          interval: '1d',
          sma50: technicals.sma50,
          sma200: technicals.sma200,
          ema20: technicals.ema20,
          ema50: technicals.ema50,
          ema200: technicals.ema200,
          rsi14: technicals.rsi14,
          macdDif: technicals.macdLine,
          macdDea: technicals.macdSignal,
          macdHist: technicals.macdHist,
          bbUpper: technicals.bbUpper,
          bbMid: technicals.bbMiddle,
          bbLower: technicals.bbLower,
          bbWidth: technicals.bbWidth,
          atr14: technicals.atr14
        }
      });
      
      logger.info(`✅ [US] 技术指标已保存: ${symbol}`);
      
    } catch (error) {
      logger.error(`❌ [US] 保存技术指标失败 [${stockData.symbol}]:`, error);
      throw error;
    }
  }

  /**
   * 确保股票在美股维度表中存在
   */
  async ensureStockExists(symbol, stockData) {
    try {
      await this.prisma.dimUsStock.upsert({
        where: { symbol: symbol },
        update: {
          name: stockData.meta?.name || symbol,
          updatedAt: new Date()
        },
        create: {
          symbol: symbol,
          name: stockData.meta?.name || symbol,
          exchange: stockData.meta?.exchange || 'US',
          country: 'US',
          currency: 'USD',
          isActive: true
        }
      });
    } catch (error) {
      logger.error(`❌ [US] 确保股票存在失败 [${symbol}]:`, error);
      throw error;
    }
  }

  /**
   * 计算技术指标
   */
  calculateTechnicalIndicators(klines) {
    const closes = klines.map(k => parseFloat(k.close));
    const highs = klines.map(k => parseFloat(k.high));
    const lows = klines.map(k => parseFloat(k.low));
    
    return {
      sma20: this.calculateSMA(closes, 20),
      sma50: this.calculateSMA(closes, 50),
      sma200: this.calculateSMA(closes, 200),
      ema20: this.calculateEMA(closes, 20),
      ema50: this.calculateEMA(closes, 50),
      ema200: this.calculateEMA(closes, 200),
      rsi14: this.calculateRSI(closes, 14),
      ...this.calculateMACD(closes),
      ...this.calculateBollingerBands(closes, 20),
      atr14: this.calculateATR(highs, lows, closes, 14)
    };
  }

  /**
   * 计算简单移动平均线
   */
  calculateSMA(data, period) {
    if (data.length < period) return null;
    const slice = data.slice(-period);
    return slice.reduce((sum, val) => sum + val, 0) / period;
  }

  /**
   * 计算指数移动平均线
   */
  calculateEMA(data, period) {
    if (data.length < period) return null;
    
    const multiplier = 2 / (period + 1);
    let ema = data.slice(0, period).reduce((sum, val) => sum + val, 0) / period;
    
    for (let i = period; i < data.length; i++) {
      ema = (data[i] * multiplier) + (ema * (1 - multiplier));
    }
    
    return ema;
  }

  /**
   * 计算RSI
   */
  calculateRSI(data, period) {
    if (data.length < period + 1) return null;
    
    let gains = 0;
    let losses = 0;
    
    for (let i = 1; i <= period; i++) {
      const change = data[data.length - i] - data[data.length - i - 1];
      if (change > 0) gains += change;
      else losses -= change;
    }
    
    const avgGain = gains / period;
    const avgLoss = losses / period;
    
    if (avgLoss === 0) return 100;
    
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  /**
   * 计算MACD
   */
  calculateMACD(data) {
    const ema12 = this.calculateEMA(data, 12);
    const ema26 = this.calculateEMA(data, 26);
    
    if (!ema12 || !ema26) return { macdLine: null, macdSignal: null, macdHist: null };
    
    const macdLine = ema12 - ema26;
    
    // 简化的信号线计算
    const macdSignal = macdLine * 0.9; // 简化版本
    const macdHist = macdLine - macdSignal;
    
    return { macdLine, macdSignal, macdHist };
  }

  /**
   * 计算布林带
   */
  calculateBollingerBands(data, period) {
    if (data.length < period) return { bbUpper: null, bbMiddle: null, bbLower: null, bbWidth: null };
    
    const sma = this.calculateSMA(data, period);
    const slice = data.slice(-period);
    
    const variance = slice.reduce((sum, val) => sum + Math.pow(val - sma, 2), 0) / period;
    const stdDev = Math.sqrt(variance);
    
    const bbUpper = sma + (stdDev * 2);
    const bbLower = sma - (stdDev * 2);
    const bbWidth = (bbUpper - bbLower) / sma * 100;
    
    return {
      bbUpper,
      bbMiddle: sma,
      bbLower,
      bbWidth
    };
  }

  /**
   * 计算ATR
   */
  calculateATR(highs, lows, closes, period) {
    if (highs.length < period + 1) return null;
    
    const trueRanges = [];
    for (let i = 1; i < highs.length; i++) {
      const tr1 = highs[i] - lows[i];
      const tr2 = Math.abs(highs[i] - closes[i - 1]);
      const tr3 = Math.abs(lows[i] - closes[i - 1]);
      trueRanges.push(Math.max(tr1, tr2, tr3));
    }
    
    return this.calculateSMA(trueRanges, period);
  }

  /**
   * 获取股票快照
   */
  async getStockSnapshots(symbols, limit = 1) {
    return await this.prisma.factUsStockSnapshot.findMany({
      where: {
        symbol: { in: symbols }
      },
      orderBy: { asOf: 'desc' },
      take: limit * symbols.length,
      include: {
        stock: true
      }
    });
  }

  /**
   * 获取K线数据
   */
  async getStockKlines(symbol, interval, limit = 100) {
    return await this.prisma.factUsStockKline.findMany({
      where: {
        symbol: symbol,
        interval: interval
      },
      orderBy: { tsOpen: 'desc' },
      take: limit
    });
  }

  /**
   * 获取技术指标
   */
  async getStockTechnicals(symbol, limit = 30) {
    return await this.prisma.factUsStockTechnical.findMany({
      where: { symbol: symbol },
      orderBy: { asOf: 'desc' },
      take: limit
    });
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
  }
}

export default UsStockService;
