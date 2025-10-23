/**
 * 简化的多市场服务
 * 专门为DataCollectionScheduler设计，提供数据收集功能
 */

import { PrismaClient } from '@prisma/client';
import UsStockService from './markets/UsStockService.js';
import JpStockService from './markets/JpStockService.js';
import HkStockService from './markets/HkStockService.js';
import CnStockService from './markets/CnStockService.js';
import logger from '../logger.js';
import { getSupportedMarkets } from '../config/index.js';

class SimpleMultiMarketService {
  constructor() {
    this.prisma = new PrismaClient();
    this.services = {};
    
    // 初始化各市场的专用服务
    this.services['US'] = new UsStockService();
    this.services['JP'] = new JpStockService();
    this.services['HK'] = new HkStockService();
    this.services['CN'] = new CnStockService();
    
    logger.info(`🌍 简化多市场服务初始化完成，支持市场: ${Object.keys(this.services).join(', ')}`);
  }

  /**
   * 获取指定市场的服务
   */
  getService(market) {
    const service = this.services[market.toUpperCase()];
    if (!service) {
      throw new Error(`不支持的市场: ${market}`);
    }
    return service;
  }

  /**
   * 获取支持的市场列表
   */
  getSupportedMarkets() {
    return Object.keys(this.services);
  }

  /**
   * 获取实时数据
   */
  async fetchRealTimeData(market, symbol) {
    const service = this.getService(market);
    return await service.fetchRealTimeData(symbol);
  }

  /**
   * 获取历史数据
   */
  async fetchHistoricalData(market, symbol, period = '1y', interval = 'd') {
    const service = this.getService(market);
    return await service.fetchHistoricalData(symbol, period, interval);
  }

  /**
   * 获取日内数据
   */
  async fetchIntradayData(market, symbol, interval = '5m') {
    const service = this.getService(market);
    // 如果市场服务有专门的日内数据方法，使用它；否则使用EODHD服务
    if (service.eodhdService && service.eodhdService.fetchIntradayData) {
      return await service.eodhdService.fetchIntradayData(symbol, interval);
    }
    // 否则返回模拟的日内数据
    const historicalData = await service.fetchHistoricalData(symbol, '2d', 'd');
    return {
      ...historicalData,
      klines: historicalData.klines.slice(-10) // 取最近10条作为模拟日内数据
    };
  }

  /**
   * 获取基本面数据
   */
  async fetchStockFundamentals(market, symbol) {
    const service = this.getService(market);
    // 如果市场服务有专门的基本面数据方法，使用它；否则使用EODHD服务
    if (service.eodhdService && service.eodhdService.fetchStockFundamentals) {
      return await service.eodhdService.fetchStockFundamentals(symbol);
    }
    // 否则返回基础信息
    return {
      symbol: symbol,
      name: symbol,
      exchange: this.getDefaultExchange(market),
      currency: this.getDefaultCurrency(market),
      country: this.getCountryCode(market),
      sector: null,
      industry: null,
      marketCap: null,
      sourceId: `${market.toLowerCase()}_basic`
    };
  }

  /**
   * 保存股票快照
   */
  async saveStockSnapshot(market, stockData) {
    const service = this.getService(market);
    return await service.saveStockSnapshot(stockData);
  }

  /**
   * 保存K线数据
   */
  async saveStockKlines(market, klines, interval) {
    const service = this.getService(market);
    return await service.saveStockKlines({ klines }, interval);
  }

  /**
   * 更新维度表
   */
  async updateDimStock(market, fundamentals) {
    const service = this.getService(market);
    return await service.ensureStockExists(fundamentals.symbol, {
      meta: {
        name: fundamentals.name,
        exchange: fundamentals.exchange
      }
    });
  }

  /**
   * 计算并保存技术指标
   */
  async calculateAndSaveTechnicals(market, stockData) {
    const service = this.getService(market);
    if (service.calculateAndSaveTechnicals) {
      return await service.calculateAndSaveTechnicals(stockData);
    }
  }

  /**
   * 获取默认交易所
   */
  getDefaultExchange(market) {
    const exchanges = {
      US: 'US',
      JP: 'T',
      HK: 'HK',
      CN: 'SHE'
    };
    return exchanges[market.toUpperCase()] || 'UNKNOWN';
  }

  /**
   * 获取默认货币
   */
  getDefaultCurrency(market) {
    const currencies = {
      US: 'USD',
      JP: 'JPY',
      HK: 'HKD',
      CN: 'CNY'
    };
    return currencies[market.toUpperCase()] || 'USD';
  }

  /**
   * 获取国家代码
   */
  getCountryCode(market) {
    const countries = {
      US: 'US',
      JP: 'JP',
      HK: 'HK',
      CN: 'CN'
    };
    return countries[market.toUpperCase()] || 'UNKNOWN';
  }

  /**
   * 资源清理
   */
  async cleanup() {
    logger.info('🧹 简化多市场服务资源清理...');
    
    // 清理各市场服务
    for (const [market, service] of Object.entries(this.services)) {
      try {
        if (service.cleanup) {
          await service.cleanup();
        }
        logger.info(`✅ [${market}] 服务清理完成`);
      } catch (error) {
        logger.error(`❌ [${market}] 服务清理失败:`, error);
      }
    }
    
    // 断开Prisma连接
    try {
      await this.prisma.$disconnect();
      logger.info('✅ Prisma 连接已断开');
    } catch (error) {
      logger.error('❌ Prisma 断开连接失败:', error);
    }
    
    logger.info('✅ 简化多市场服务资源清理完成');
  }
}

export default SimpleMultiMarketService;