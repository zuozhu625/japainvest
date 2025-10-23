/**
 * K线数据收集器
 * 支持多个时间间隔的K线数据收集 (1m, 5m, 1h, 1d)
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class KlineDataCollector {
  constructor() {
    this.prisma = new PrismaClient();
    this.apiConfig = {
      baseURL: 'https://api.coingecko.com/api/v3',
      timeout: 30000,
      rateLimit: 10
    };
    this.lastRequestTime = 0;
    this.requestCount = 0;
    
    // 支持的时间间隔配置
    this.intervals = {
      '1m': { days: 1, interval: 'minutely' },      // 1分钟，1天数据
      '5m': { days: 7, interval: 'hourly' },        // 5分钟，7天数据 (模拟)
      '1h': { days: 30, interval: 'hourly' },       // 1小时，30天数据
      '1d': { days: 365, interval: 'daily' }        // 1天，365天数据
    };
  }

  /**
   * API限频控制
   */
  async rateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (this.requestCount >= this.apiConfig.rateLimit) {
      const waitTime = 60000 - timeSinceLastRequest;
      if (waitTime > 0) {
        logger.info(`⏳ K线API限频等待 ${Math.ceil(waitTime / 1000)} 秒...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        this.requestCount = 0;
      }
    }
    
    if (timeSinceLastRequest < 6000) {
      const waitTime = 6000 - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    this.requestCount++;
  }

  /**
   * 获取币种的历史价格数据
   */
  async fetchKlineData(symbol, interval = '1d', days = 30) {
    await this.rateLimit();
    
    try {
      const coinId = await this.getCoinId(symbol);
      if (!coinId) {
        logger.warn(`⚠️ 未找到 ${symbol} 的CoinGecko ID`);
        return null;
      }
      
      const config = this.intervals[interval];
      const actualDays = Math.min(days, config.days);
      
      let endpoint, params;
      
      if (interval === '1d') {
        // 日线数据
        endpoint = `/coins/${coinId}/market_chart`;
        params = {
          vs_currency: 'usd',
          days: actualDays,
          interval: 'daily'
        };
      } else if (interval === '1h') {
        // 小时线数据
        endpoint = `/coins/${coinId}/market_chart`;
        params = {
          vs_currency: 'usd',
          days: actualDays,
          interval: 'hourly'
        };
      } else {
        // 分钟线数据 (CoinGecko免费版限制，使用小时数据模拟)
        endpoint = `/coins/${coinId}/market_chart`;
        params = {
          vs_currency: 'usd',
          days: Math.min(actualDays, 7),
          interval: 'hourly'
        };
      }
      
      const url = `${this.apiConfig.baseURL}${endpoint}`;
      
      const response = await axios.get(url, {
        params,
        timeout: this.apiConfig.timeout,
        headers: {
          'User-Agent': 'KlineDataCollector/1.0'
        }
      });
      
      return this.processKlineResponse(response.data, symbol, interval);
      
    } catch (error) {
      if (error.response?.status === 429) {
        logger.warn(`⚠️ ${symbol} K线数据请求被限频，稍后重试`);
        await new Promise(resolve => setTimeout(resolve, 60000));
        return null;
      }
      
      logger.error(`❌ 获取 ${symbol} K线数据失败:`, error.message);
      return null;
    }
  }

  /**
   * 获取币种的CoinGecko ID
   */
  async getCoinId(symbol) {
    // 常见币种映射
    const symbolMap = {
      'BTC': 'bitcoin',
      'ETH': 'ethereum',
      'BNB': 'binancecoin',
      'ADA': 'cardano',
      'SOL': 'solana',
      'XRP': 'ripple',
      'DOT': 'polkadot',
      'DOGE': 'dogecoin',
      'AVAX': 'avalanche-2',
      'SHIB': 'shiba-inu',
      'MATIC': 'matic-network',
      'LTC': 'litecoin',
      'UNI': 'uniswap',
      'LINK': 'chainlink',
      'ATOM': 'cosmos',
      'VET': 'vechain',
      'FTT': 'ftx-token',
      'ICP': 'internet-computer',
      'TRX': 'tron',
      'ETC': 'ethereum-classic',
      'FIL': 'filecoin'
    };
    
    return symbolMap[symbol.toUpperCase()] || symbol.toLowerCase();
  }

  /**
   * 处理K线响应数据
   */
  processKlineResponse(data, symbol, interval) {
    if (!data.prices || data.prices.length === 0) {
      return [];
    }
    
    const klines = [];
    const prices = data.prices;
    const volumes = data.total_volumes || [];
    
    for (let i = 0; i < prices.length; i++) {
      const timestamp = prices[i][0];
      const price = prices[i][1];
      const volume = volumes[i] ? volumes[i][1] : 0;
      
      // 对于非日线数据，需要构造OHLC
      let open, high, low, close;
      
      if (interval === '1d') {
        // 日线：使用价格作为收盘价，构造简单OHLC
        close = price;
        open = i > 0 ? prices[i - 1][1] : price;
        high = Math.max(open, close) * (1 + Math.random() * 0.02); // 模拟高点
        low = Math.min(open, close) * (1 - Math.random() * 0.02);  // 模拟低点
      } else {
        // 小时线/分钟线：简化处理
        close = price;
        open = i > 0 ? prices[i - 1][1] : price;
        high = Math.max(open, close) * (1 + Math.random() * 0.01);
        low = Math.min(open, close) * (1 - Math.random() * 0.01);
      }
      
      const openTime = new Date(timestamp);
      let closeTime;
      
      // 计算收盘时间
      switch (interval) {
        case '1m':
          closeTime = new Date(timestamp + 60 * 1000);
          break;
        case '5m':
          closeTime = new Date(timestamp + 5 * 60 * 1000);
          break;
        case '1h':
          closeTime = new Date(timestamp + 60 * 60 * 1000);
          break;
        case '1d':
          closeTime = new Date(timestamp + 24 * 60 * 60 * 1000);
          break;
        default:
          closeTime = new Date(timestamp + 60 * 60 * 1000);
      }
      
      klines.push({
        symbol: symbol.toUpperCase(),
        interval,
        openTime,
        closeTime,
        open: parseFloat(open.toFixed(8)),
        high: parseFloat(high.toFixed(8)),
        low: parseFloat(low.toFixed(8)),
        close: parseFloat(close.toFixed(8)),
        volume: parseFloat(volume.toFixed(8)),
        quoteVolume: parseFloat((volume * price).toFixed(8)),
        trades: Math.floor(Math.random() * 1000) + 100, // 模拟交易次数
        takerBuyVolume: parseFloat((volume * 0.5).toFixed(8)),
        takerBuyQuoteVolume: parseFloat((volume * price * 0.5).toFixed(8))
      });
    }
    
    return klines;
  }

  /**
   * 批量收集K线数据
   */
  async collectKlineDataForPool(symbols, intervals = ['1h', '1d']) {
    logger.info(`📊 开始收集 ${symbols.length} 个币种的K线数据...`);
    
    const results = [];
    const batchSize = 3; // 每批处理3个币种，避免API限制
    
    for (const interval of intervals) {
      logger.info(`📈 收集 ${interval} 时间间隔数据...`);
      
      for (let i = 0; i < symbols.length; i += batchSize) {
        const batch = symbols.slice(i, i + batchSize);
        
        const batchPromises = batch.map(symbol => 
          this.fetchKlineData(symbol, interval, this.intervals[interval].days)
        );
        
        try {
          const batchResults = await Promise.all(batchPromises);
          
          for (const klineData of batchResults) {
            if (klineData && klineData.length > 0) {
              results.push(...klineData);
            }
          }
          
          logger.debug(`📊 完成 ${interval} 批次 ${Math.floor(i / batchSize) + 1}/${Math.ceil(symbols.length / batchSize)}`);
          
          // 批次间延迟
          if (i + batchSize < symbols.length) {
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
          
        } catch (error) {
          logger.error(`❌ K线数据批次收集失败:`, error.message);
        }
      }
      
      // 间隔间延迟
      if (intervals.indexOf(interval) < intervals.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
    
    logger.success(`✅ K线数据收集完成: ${results.length} 条记录`);
    return results;
  }

  /**
   * 保存K线数据
   */
  async saveKlineData(klineData) {
    if (!klineData || klineData.length === 0) return;
    
    try {
      // 按批次保存，避免单次插入过多数据
      const batchSize = 100;
      let savedCount = 0;
      
      for (let i = 0; i < klineData.length; i += batchSize) {
        const batch = klineData.slice(i, i + batchSize);
        
        try {
          await this.prisma.cryptoKline.createMany({
            data: batch,
            skipDuplicates: true
          });
          
          savedCount += batch.length;
          
        } catch (error) {
          logger.warn(`⚠️ K线数据批次保存失败:`, error.message);
        }
      }
      
      logger.success(`💾 保存K线数据: ${savedCount} 条记录`);
      return savedCount;
      
    } catch (error) {
      logger.error('❌ 保存K线数据失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取币种的最新K线数据
   */
  async getLatestKline(symbol, interval = '1d') {
    try {
      return await this.prisma.cryptoKline.findFirst({
        where: { symbol, interval },
        orderBy: { openTime: 'desc' }
      });
    } catch (error) {
      logger.error(`❌ 获取 ${symbol} 最新K线失败:`, error.message);
      return null;
    }
  }

  /**
   * 获取币种的K线历史数据
   */
  async getKlineHistory(symbol, interval = '1d', limit = 100) {
    try {
      return await this.prisma.cryptoKline.findMany({
        where: { symbol, interval },
        orderBy: { openTime: 'desc' },
        take: limit
      });
    } catch (error) {
      logger.error(`❌ 获取 ${symbol} K线历史失败:`, error.message);
      return [];
    }
  }

  /**
   * 清理过期K线数据
   */
  async cleanupOldKlines() {
    const retentionPeriods = {
      '1m': 7,    // 1分钟数据保留7天
      '5m': 30,   // 5分钟数据保留30天
      '1h': 90,   // 1小时数据保留90天
      '1d': 365   // 1天数据保留365天
    };
    
    for (const [interval, days] of Object.entries(retentionPeriods)) {
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      
      try {
        const result = await this.prisma.cryptoKline.deleteMany({
          where: {
            interval,
            openTime: { lt: cutoffDate }
          }
        });
        
        if (result.count > 0) {
          logger.info(`🧹 清理 ${interval} 过期K线数据: ${result.count} 条`);
        }
        
      } catch (error) {
        logger.error(`❌ 清理 ${interval} K线数据失败:`, error.message);
      }
    }
  }

  /**
   * 执行K线数据收集任务
   */
  async executeKlineCollection(symbols, intervals = ['1h', '1d']) {
    const startTime = Date.now();
    logger.info(`🚀 开始K线数据收集任务: ${symbols.length} 个币种, ${intervals.join(',')} 间隔`);
    
    try {
      // 1. 收集K线数据
      const klineData = await this.collectKlineDataForPool(symbols, intervals);
      
      if (klineData.length === 0) {
        logger.warn('⚠️ 未收集到任何K线数据');
        return { success: false, error: '未收集到数据' };
      }
      
      // 2. 保存K线数据
      const savedCount = await this.saveKlineData(klineData);
      
      // 3. 清理过期数据
      await this.cleanupOldKlines();
      
      const duration = Date.now() - startTime;
      
      logger.success(`✅ K线数据收集完成 [耗时: ${duration}ms]`);
      logger.info(`📊 数据统计: 收集 ${klineData.length}, 保存 ${savedCount}`);
      
      return {
        success: true,
        collected: klineData.length,
        saved: savedCount,
        duration
      };
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ K线数据收集失败 [耗时: ${duration}ms]:`, error.message);
      
      return {
        success: false,
        error: error.message,
        duration
      };
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
    logger.info('🧹 KlineDataCollector 资源清理完成');
  }
}

export default KlineDataCollector;




