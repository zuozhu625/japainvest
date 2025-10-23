/**
 * 多市场服务管理器
 * 统一管理所有市场的股票数据服务
 */

import UsStockService from './markets/UsStockService.js';
import JpStockService from './markets/JpStockService.js';
import HkStockService from './markets/HkStockService.js';
import CnStockService from './markets/CnStockService.js';
import { getSupportedMarkets, getMarketConfig, isMarketOpen, getAllMarketsStatus } from '../config/index.js';
import logger from '../logger.js';

class MultiMarketService {
  constructor() {
    this.services = new Map();
    this.initializeServices();
  }

  /**
   * 初始化所有市场服务
   */
  initializeServices() {
    try {
      // 初始化各市场服务
      this.services.set('US', new UsStockService());
      this.services.set('JP', new JpStockService());
      this.services.set('HK', new HkStockService());
      this.services.set('CN', new CnStockService());
      
      logger.info('🌍 多市场服务初始化完成');
      logger.info(`📊 支持的市场: ${Array.from(this.services.keys()).join(', ')}`);
      
    } catch (error) {
      logger.error('❌ 多市场服务初始化失败:', error);
      throw error;
    }
  }

  /**
   * 获取指定市场的服务
   */
  getMarketService(market) {
    const marketCode = market?.toUpperCase();
    const service = this.services.get(marketCode);
    
    if (!service) {
      throw new Error(`Unsupported market: ${market}`);
    }
    
    return service;
  }

  /**
   * 获取所有市场服务
   */
  getAllMarketServices() {
    return Array.from(this.services.values());
  }

  /**
   * 获取支持的市场列表
   */
  getSupportedMarkets() {
    return Array.from(this.services.keys());
  }

  /**
   * 收集所有市场的总览数据
   */
  async collectAllMarketsOverview() {
    logger.info('🌍 开始收集所有市场总览数据...');
    const startTime = Date.now();
    const results = {};
    
    for (const [market, service] of this.services) {
      try {
        // 检查市场是否开放
        if (!isMarketOpen(market)) {
          logger.info(`⏰ [${market}] 市场未开放，跳过数据收集`);
          results[market] = {
            success: false,
            reason: 'market_closed',
            data: null
          };
          continue;
        }
        
        logger.info(`📊 [${market}] 开始收集市场总览数据...`);
        const result = await service.collectMarketOverview();
        results[market] = result;
        
        logger.info(`✅ [${market}] 市场总览数据收集完成`);
        
      } catch (error) {
        logger.error(`❌ [${market}] 市场总览数据收集失败:`, error.message);
        results[market] = {
          success: false,
          error: error.message,
          data: null
        };
      }
    }
    
    const duration = Date.now() - startTime;
    const successCount = Object.values(results).filter(r => r.success).length;
    
    logger.info(`🌍 所有市场总览数据收集完成: ${successCount}/${this.services.size} 成功 [耗时: ${duration}ms]`);
    
    return {
      success: successCount > 0,
      results,
      summary: {
        totalMarkets: this.services.size,
        successCount,
        failureCount: this.services.size - successCount,
        duration
      }
    };
  }

  /**
   * 收集所有市场的个股数据
   */
  async collectAllMarketsStockData() {
    logger.info('🌍 开始收集所有市场个股数据...');
    const startTime = Date.now();
    const results = {};
    
    for (const [market, service] of this.services) {
      try {
        // 检查市场是否开放
        if (!isMarketOpen(market)) {
          logger.info(`⏰ [${market}] 市场未开放，跳过数据收集`);
          results[market] = {
            success: false,
            reason: 'market_closed',
            data: null
          };
          continue;
        }
        
        logger.info(`📊 [${market}] 开始收集个股数据...`);
        const result = await service.collectStockData();
        results[market] = result;
        
        logger.info(`✅ [${market}] 个股数据收集完成`);
        
      } catch (error) {
        logger.error(`❌ [${market}] 个股数据收集失败:`, error.message);
        results[market] = {
          success: false,
          error: error.message,
          data: null
        };
      }
    }
    
    const duration = Date.now() - startTime;
    const successCount = Object.values(results).filter(r => r.success).length;
    
    logger.info(`🌍 所有市场个股数据收集完成: ${successCount}/${this.services.size} 成功 [耗时: ${duration}ms]`);
    
    return {
      success: successCount > 0,
      results,
      summary: {
        totalMarkets: this.services.size,
        successCount,
        failureCount: this.services.size - successCount,
        duration
      }
    };
  }

  /**
   * 计算所有市场的技术指标
   */
  async calculateAllMarketsTechnicals() {
    logger.info('🌍 开始计算所有市场技术指标...');
    const startTime = Date.now();
    const results = {};
    
    for (const [market, service] of this.services) {
      try {
        logger.info(`🔢 [${market}] 开始计算技术指标...`);
        const result = await service.calculateAllTechnicals();
        results[market] = result;
        
        logger.info(`✅ [${market}] 技术指标计算完成`);
        
      } catch (error) {
        logger.error(`❌ [${market}] 技术指标计算失败:`, error.message);
        results[market] = {
          success: false,
          error: error.message,
          data: null
        };
      }
    }
    
    const duration = Date.now() - startTime;
    const successCount = Object.values(results).filter(r => r.success).length;
    
    logger.info(`🌍 所有市场技术指标计算完成: ${successCount}/${this.services.size} 成功 [耗时: ${duration}ms]`);
    
    return {
      success: successCount > 0,
      results,
      summary: {
        totalMarkets: this.services.size,
        successCount,
        failureCount: this.services.size - successCount,
        duration
      }
    };
  }

  /**
   * 获取所有市场健康状态
   */
  async getAllMarketsHealthStatus() {
    const healthStatuses = {};
    
    for (const [market, service] of this.services) {
      try {
        const status = await service.getHealthStatus();
        healthStatuses[market] = status;
      } catch (error) {
        healthStatuses[market] = {
          market,
          status: 'unhealthy',
          error: error.message,
          timestamp: new Date().toISOString()
        };
      }
    }
    
    return {
      timestamp: new Date().toISOString(),
      markets: healthStatuses,
      summary: {
        totalMarkets: this.services.size,
        healthyCount: Object.values(healthStatuses).filter(s => s.status === 'healthy').length,
        unhealthyCount: Object.values(healthStatuses).filter(s => s.status === 'unhealthy').length
      }
    };
  }

  /**
   * 获取全球市场状态
   */
  async getGlobalMarketStatus() {
    const marketStatuses = getAllMarketsStatus();
    const healthStatuses = await this.getAllMarketsHealthStatus();
    
    return {
      timestamp: new Date().toISOString(),
      markets: marketStatuses.map(market => ({
        ...market,
        health: healthStatuses.markets[market.market]
      })),
      summary: {
        totalMarkets: marketStatuses.length,
        openMarkets: marketStatuses.filter(m => m.isOpen).length,
        closedMarkets: marketStatuses.filter(m => !m.isOpen).length,
        healthyServices: healthStatuses.summary.healthyCount,
        unhealthyServices: healthStatuses.summary.unhealthyCount
      }
    };
  }

  /**
   * 获取指定市场的股票快照
   */
  async getStockSnapshot(market, symbol) {
    const service = this.getMarketService(market);
    
    try {
      // 从数据库获取最新快照
      const snapshot = await service.prisma.factStockSnapshot.findFirst({
        where: {
          market: market.toUpperCase(),
          symbol
        },
        orderBy: { asOf: 'desc' }
      });
      
      return snapshot;
      
    } catch (error) {
      logger.error(`❌ [${market}] 获取股票快照失败 [${symbol}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取指定市场的热门股票
   */
  async getHotStocks(market, limit = 20) {
    const service = this.getMarketService(market);
    
    try {
      const hotStocks = await service.prisma.factStockSnapshot.findMany({
        where: {
          market: market.toUpperCase(),
          heatScore: { not: null },
          turnoverUsd: { gt: 1000000 } // 最小成交额过滤
        },
        orderBy: { heatScore: 'desc' },
        take: limit,
        include: {
          stock: {
            select: {
              name: true,
              exchange: true,
              sectorId: true
            }
          }
        }
      });
      
      return hotStocks;
      
    } catch (error) {
      logger.error(`❌ [${market}] 获取热门股票失败:`, error.message);
      throw error;
    }
  }

  /**
   * 获取全球热门股票
   */
  async getGlobalHotStocks(limit = 50) {
    const results = {};
    const allHotStocks = [];
    
    for (const market of this.getSupportedMarkets()) {
      try {
        const hotStocks = await this.getHotStocks(market, Math.ceil(limit / 4));
        results[market] = hotStocks;
        allHotStocks.push(...hotStocks.map(stock => ({ ...stock, market })));
      } catch (error) {
        logger.error(`❌ [${market}] 获取全球热门股票失败:`, error.message);
        results[market] = [];
      }
    }
    
    // 按热度评分排序
    allHotStocks.sort((a, b) => (b.heatScore || 0) - (a.heatScore || 0));
    
    return {
      global: allHotStocks.slice(0, limit),
      byMarket: results,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 资源清理
   */
  async cleanup() {
    logger.info('🧹 MultiMarketService 资源清理...');
    
    const cleanupPromises = Array.from(this.services.values()).map(service => 
      service.cleanup().catch(error => 
        logger.error('❌ 服务清理失败:', error)
      )
    );
    
    await Promise.all(cleanupPromises);
    this.services.clear();
    
    logger.info('✅ MultiMarketService 资源清理完成');
  }
}

export default MultiMarketService;