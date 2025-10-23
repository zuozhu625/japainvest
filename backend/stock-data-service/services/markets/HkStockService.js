/**
 * 港股数据服务
 * 专门处理港股数据，使用独立的港股数据表
 */

import { PrismaClient } from '@prisma/client';
import EodhdService from '../data-sources/EodhdService.js';
import logger from '../../logger.js';

class HkStockService {
  constructor() {
    this.prisma = new PrismaClient();
    this.eodhdService = new EodhdService('HK');
    this.market = 'HK';
    this.currency = 'HKD';
  }

  async fetchRealTimeData(symbol) {
    return await this.eodhdService.fetchRealTimeData(symbol);
  }

  async fetchHistoricalData(symbol, period = '30d', interval = 'd') {
    return await this.eodhdService.fetchHistoricalData(symbol, period, interval);
  }

  async saveStockSnapshot(stockData) {
    try {
      const { symbol, meta, timestamp } = stockData;
      await this.ensureStockExists(symbol, stockData);
      
      await this.prisma.factHkStockSnapshot.upsert({
        where: { symbol_asOf: { symbol, asOf: timestamp } },
        update: {
          currentPrice: meta.currentPrice,
          previousClose: meta.previousClose,
          chgIntradayPct: meta.chgIntradayPct,
          marketCap: meta.marketCap,
          volume: meta.volume,
          dayHigh: meta.dayHigh,
          dayLow: meta.dayLow,
          hiLoRangePct: meta.hiLoRangePct,
          sourceId: stockData.sourceId
        },
        create: {
          symbol, asOf: timestamp,
          currentPrice: meta.currentPrice,
          previousClose: meta.previousClose,
          chgIntradayPct: meta.chgIntradayPct,
          marketCap: meta.marketCap,
          volume: meta.volume,
          dayHigh: meta.dayHigh,
          dayLow: meta.dayLow,
          hiLoRangePct: meta.hiLoRangePct,
          sourceId: stockData.sourceId
        }
      });
      
      logger.info(`✅ [HK] 股票快照已保存: ${symbol}`);
    } catch (error) {
      logger.error(`❌ [HK] 保存股票快照失败 [${stockData.symbol}]:`, error);
      throw error;
    }
  }

  async saveStockKlines(stockData, interval) {
    try {
      const { symbol, klines } = stockData;
      await this.ensureStockExists(symbol, stockData);
      
      for (const kline of klines) {
        await this.prisma.factHkStockKline.upsert({
          where: {
            symbol_interval_tsOpen: {
              symbol, interval, tsOpen: kline.tsOpen
            }
          },
          update: {
            open: kline.open, high: kline.high, low: kline.low,
            close: kline.close, volume: kline.volume,
            adjClose: kline.adjClose || kline.close,
            sourceId: stockData.sourceId
          },
          create: {
            symbol, interval, tsOpen: kline.tsOpen,
            open: kline.open, high: kline.high, low: kline.low,
            close: kline.close, volume: kline.volume,
            adjClose: kline.adjClose || kline.close,
            sourceId: stockData.sourceId
          }
        });
      }
      
      logger.info(`✅ [HK] K线数据已保存: ${symbol} (${klines.length} 条)`);
    } catch (error) {
      logger.error(`❌ [HK] 保存K线数据失败 [${stockData.symbol}]:`, error);
      throw error;
    }
  }

  async calculateAndSaveTechnicals(stockData) {
    try {
      const { symbol, klines } = stockData;
      if (klines.length < 20) {
        logger.warn(`⚠️ [HK] K线数据不足，跳过技术指标计算: ${symbol}`);
        return;
      }
      
      const rawTechnicals = this.calculateTechnicalIndicators(klines);
      // 仅写入数据库存在的字段，避免携带未知字段（如 macdLine/macdSignal/bbMiddle）
      const technicals = {
        sma20: rawTechnicals.sma20 ?? null,
        sma50: rawTechnicals.sma50 ?? null,
        sma200: rawTechnicals.sma200 ?? null,
        ema20: rawTechnicals.ema20 ?? null,
        ema50: rawTechnicals.ema50 ?? null,
        ema200: rawTechnicals.ema200 ?? null,
        rsi14: rawTechnicals.rsi14 ?? null,
        macdDif: rawTechnicals.macdLine ?? null,
        macdDea: rawTechnicals.macdSignal ?? null,
        macdHist: rawTechnicals.macdHist ?? null,
        bbUpper: rawTechnicals.bbUpper ?? null,
        bbMid: rawTechnicals.bbMiddle ?? null,
        bbLower: rawTechnicals.bbLower ?? null,
        bbWidth: rawTechnicals.bbWidth ?? null,
        atr14: rawTechnicals.atr14 ?? null
      };
      const latestKline = klines[klines.length - 1];
      
      await this.prisma.factHkStockTechnical.upsert({
        where: {
          symbol_interval_asOf: {
            symbol, interval: '1d', asOf: latestKline.tsOpen
          }
        },
        update: technicals,
        create: { symbol, asOf: latestKline.tsOpen, interval: '1d', ...technicals }
      });
      
      logger.info(`✅ [HK] 技术指标已保存: ${symbol}`);
    } catch (error) {
      logger.error(`❌ [HK] 保存技术指标失败 [${stockData.symbol}]:`, error);
      throw error;
    }
  }

  async ensureStockExists(symbol, stockData) {
    try {
      await this.prisma.dimHkStock.upsert({
        where: { symbol },
        update: { name: stockData.meta?.name || symbol, updatedAt: new Date() },
        create: {
          symbol, name: stockData.meta?.name || symbol,
          exchange: stockData.meta?.exchange || 'HK',
          country: 'HK', currency: 'HKD', isActive: true
        }
      });
    } catch (error) {
      logger.error(`❌ [HK] 确保股票存在失败 [${symbol}]:`, error);
      throw error;
    }
  }

  // 技术指标计算方法（复用）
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

  calculateSMA(data, period) {
    if (data.length < period) return null;
    return data.slice(-period).reduce((sum, val) => sum + val, 0) / period;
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
    let gains = 0, losses = 0;
    for (let i = 1; i <= period; i++) {
      const change = data[data.length - i] - data[data.length - i - 1];
      if (change > 0) gains += change;
      else losses -= change;
    }
    const avgGain = gains / period, avgLoss = losses / period;
    if (avgLoss === 0) return 100;
    return 100 - (100 / (1 + avgGain / avgLoss));
  }

  calculateMACD(data) {
    const ema12 = this.calculateEMA(data, 12);
    const ema26 = this.calculateEMA(data, 26);
    if (!ema12 || !ema26) return { macdLine: null, macdSignal: null, macdHist: null };
    const macdLine = ema12 - ema26;
    const macdSignal = macdLine * 0.9;
    return { macdLine, macdSignal, macdHist: macdLine - macdSignal };
  }

  calculateBollingerBands(data, period) {
    if (data.length < period) return { bbUpper: null, bbMiddle: null, bbLower: null, bbWidth: null };
    const sma = this.calculateSMA(data, period);
    const variance = data.slice(-period).reduce((sum, val) => sum + Math.pow(val - sma, 2), 0) / period;
    const stdDev = Math.sqrt(variance);
    const bbUpper = sma + (stdDev * 2), bbLower = sma - (stdDev * 2);
    return { bbUpper, bbMiddle: sma, bbLower, bbWidth: (bbUpper - bbLower) / sma * 100 };
  }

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

  async cleanup() {
    await this.prisma.$disconnect();
  }
}

export default HkStockService;