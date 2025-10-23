/**
 * 多市场数据收集代理
 * 功能: 统一调度所有市场的数据收集任务
 */

import cron from 'node-cron';
import MultiMarketService from '../services/MultiMarketService.js';
import RedisCache from '../utils/RedisCache.js';
import { getAllMarketsStatus, isMarketOpen } from '../config/index.js';
import logger from '../logger.js';

class MultiMarketAgent {
  constructor() {
    this.multiMarketService = new MultiMarketService();
    this.cache = new RedisCache();
    this.isRunning = false;
    this.jobs = new Map();
    
    // 全局任务配置
    this.globalSchedules = {
      // 全球市场总览数据收集 - 每30分钟
      globalMarketOverview: {
        cron: '*/30 * * * *',
        name: '全球市场总览数据收集',
        handler: this.collectGlobalMarketData.bind(this)
      },
      
      // 全球个股数据收集 - 每小时
      globalStockData: {
        cron: '0 * * * *',
        name: '全球个股数据收集',
        handler: this.collectGlobalStockData.bind(this)
      },
      
      // 全球技术指标计算 - 每2小时
      globalTechnicals: {
        cron: '0 */2 * * *',
        name: '全球技术指标计算',
        handler: this.calculateGlobalTechnicals.bind(this)
      },
      
      // 全球缓存更新 - 每15分钟
      globalCacheUpdate: {
        cron: '*/15 * * * *',
        name: '全球缓存更新',
        handler: this.updateGlobalCache.bind(this)
      },
      
      // 全球健康检查 - 每5分钟
      globalHealthCheck: {
        cron: '*/5 * * * *',
        name: '全球健康检查',
        handler: this.performGlobalHealthCheck.bind(this)
      },
      
      // 数据清理 - 每天凌晨3点
      dataCleanup: {
        cron: '0 3 * * *',
        name: '数据清理',
        handler: this.cleanupOldData.bind(this)
      }
    };
    
    // 市场特定任务配置
    this.marketSchedules = {
      // 美股 - 美东时间
      US: {
        timezone: 'America/New_York',
        tasks: {
          marketOverview: { cron: '0 9-16 * * 1-5', handler: 'collectMarketOverview' },
          stockData: { cron: '30 9,11,13,15 * * 1-5', handler: 'collectStockData' },
          technicals: { cron: '45 10,12,14,16 * * 1-5', handler: 'calculateAllTechnicals' }
        }
      },
      
      // 日股 - 日本时间
      JP: {
        timezone: 'Asia/Tokyo',
        tasks: {
          marketOverview: { cron: '0 9,10,11,13,14,15 * * 1-5', handler: 'collectMarketOverview' },
          stockData: { cron: '30 9,10,11,13,14 * * 1-5', handler: 'collectStockData' },
          technicals: { cron: '45 10,11,14,15 * * 1-5', handler: 'calculateAllTechnicals' }
        }
      },
      
      // 港股 - 香港时间
      HK: {
        timezone: 'Asia/Hong_Kong',
        tasks: {
          marketOverview: { cron: '0 9,10,11,13,14,15,16 * * 1-5', handler: 'collectMarketOverview' },
          stockData: { cron: '30 9,10,11,13,14,15 * * 1-5', handler: 'collectStockData' },
          technicals: { cron: '45 10,11,14,15 * * 1-5', handler: 'calculateAllTechnicals' }
        }
      },
      
      // A股 - 北京时间
      CN: {
        timezone: 'Asia/Shanghai',
        tasks: {
          marketOverview: { cron: '0 9,10,11,13,14,15 * * 1-5', handler: 'collectMarketOverview' },
          stockData: { cron: '30 9,10,11,13,14 * * 1-5', handler: 'collectStockData' },
          technicals: { cron: '45 10,11,14,15 * * 1-5', handler: 'calculateAllTechnicals' }
        }
      }
    };
  }

  /**
   * 启动代理
   */
  async start() {
    if (this.isRunning) {
      logger.warn('⚠️ 多市场数据收集代理已在运行中');
      return;
    }

    logger.info('🚀 启动多市场数据收集代理...');
    
    try {
      // 启动全局任务
      await this.startGlobalTasks();
      
      // 启动市场特定任务
      await this.startMarketSpecificTasks();
      
      this.isRunning = true;
      this.startTime = Date.now();
      
      logger.info('🎯 多市场数据收集代理启动完成');
      logger.info(`📊 全局任务: ${Object.keys(this.globalSchedules).length} 个`);
      logger.info(`🌍 市场任务: ${Object.keys(this.marketSchedules).length} 个市场`);
      
      // 启动后立即执行一次健康检查
      await this.performGlobalHealthCheck();
      
    } catch (error) {
      logger.error('❌ 多市场数据收集代理启动失败:', error);
      throw error;
    }
  }

  /**
   * 启动全局任务
   */
  async startGlobalTasks() {
    for (const [taskName, config] of Object.entries(this.globalSchedules)) {
      const job = cron.schedule(config.cron, async () => {
        await this.executeTask(`global_${taskName}`, config);
      }, {
        scheduled: false,
        timezone: 'UTC'
      });
      
      this.jobs.set(`global_${taskName}`, job);
      job.start();
      
      logger.info(`📅 全局任务已调度: ${config.name} (${config.cron})`);
    }
  }

  /**
   * 启动市场特定任务
   */
  async startMarketSpecificTasks() {
    for (const [market, marketConfig] of Object.entries(this.marketSchedules)) {
      for (const [taskName, taskConfig] of Object.entries(marketConfig.tasks)) {
        const job = cron.schedule(taskConfig.cron, async () => {
          await this.executeMarketTask(market, taskName, taskConfig);
        }, {
          scheduled: false,
          timezone: marketConfig.timezone
        });
        
        const jobKey = `${market}_${taskName}`;
        this.jobs.set(jobKey, job);
        job.start();
        
        logger.info(`📅 [${market}] 任务已调度: ${taskName} (${taskConfig.cron}) [${marketConfig.timezone}]`);
      }
    }
  }

  /**
   * 停止代理
   */
  async stop() {
    if (!this.isRunning) {
      logger.warn('⚠️ 多市场数据收集代理未在运行');
      return;
    }

    logger.info('🛑 停止多市场数据收集代理...');
    
    try {
      // 停止所有定时任务
      for (const [taskName, job] of this.jobs) {
        job.stop();
        logger.info(`⏹️ 停止任务: ${taskName}`);
      }
      
      this.jobs.clear();
      this.isRunning = false;
      
      // 清理资源
      await this.multiMarketService.cleanup();
      await this.cache.disconnect();
      
      logger.info('✅ 多市场数据收集代理已停止');
      
    } catch (error) {
      logger.error('❌ 多市场数据收集代理停止失败:', error);
      throw error;
    }
  }

  /**
   * 执行全局任务
   */
  async executeTask(taskName, config) {
    const startTime = Date.now();
    
    try {
      logger.info(`🔄 开始执行: ${config.name}`);
      
      await config.handler();
      
      const duration = Date.now() - startTime;
      logger.info(`✅ ${config.name}完成 [耗时: ${duration}ms]`);
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ ${config.name}失败 [耗时: ${duration}ms]:`, error);
    }
  }

  /**
   * 执行市场特定任务
   */
  async executeMarketTask(market, taskName, taskConfig) {
    const startTime = Date.now();
    
    try {
      // 检查市场是否开放
      if (!isMarketOpen(market)) {
        logger.info(`⏰ [${market}] 市场未开放，跳过任务: ${taskName}`);
        return;
      }
      
      logger.info(`🔄 [${market}] 开始执行: ${taskName}`);
      
      const service = this.multiMarketService.getMarketService(market);
      const handler = service[taskConfig.handler];
      
      if (typeof handler === 'function') {
        await handler.call(service);
      } else {
        throw new Error(`Handler not found: ${taskConfig.handler}`);
      }
      
      const duration = Date.now() - startTime;
      logger.info(`✅ [${market}] ${taskName}完成 [耗时: ${duration}ms]`);
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ [${market}] ${taskName}失败 [耗时: ${duration}ms]:`, error);
    }
  }

  /**
   * 收集全球市场数据
   */
  async collectGlobalMarketData() {
    try {
      const result = await this.multiMarketService.collectAllMarketsOverview();
      
      if (result.success) {
        // 更新全球市场缓存
        await this.cache.cacheGlobalMarketOverview(result);
        logger.info(`📊 全球市场数据收集成功: ${result.summary.successCount}/${result.summary.totalMarkets} 个市场`);
      }
      
      return result;
      
    } catch (error) {
      logger.error('❌ 全球市场数据收集失败:', error);
      throw error;
    }
  }

  /**
   * 收集全球个股数据
   */
  async collectGlobalStockData() {
    try {
      const result = await this.multiMarketService.collectAllMarketsStockData();
      
      if (result.success) {
        logger.info(`📊 全球个股数据收集成功: ${result.summary.successCount}/${result.summary.totalMarkets} 个市场`);
        
        // 更新全球热门股票缓存
        await this.updateGlobalHotStocksCache();
      }
      
      return result;
      
    } catch (error) {
      logger.error('❌ 全球个股数据收集失败:', error);
      throw error;
    }
  }

  /**
   * 计算全球技术指标
   */
  async calculateGlobalTechnicals() {
    try {
      const result = await this.multiMarketService.calculateAllMarketsTechnicals();
      
      if (result.success) {
        logger.info(`🔢 全球技术指标计算成功: ${result.summary.successCount}/${result.summary.totalMarkets} 个市场`);
      }
      
      return result;
      
    } catch (error) {
      logger.error('❌ 全球技术指标计算失败:', error);
      throw error;
    }
  }

  /**
   * 更新全球缓存
   */
  async updateGlobalCache() {
    try {
      // 更新全球市场状态缓存
      const globalStatus = await this.multiMarketService.getGlobalMarketStatus();
      await this.cache.cacheGlobalMarketStatus(globalStatus);
      
      // 更新全球热门股票缓存
      await this.updateGlobalHotStocksCache();
      
      logger.info('🔄 全球缓存更新完成');
      
    } catch (error) {
      logger.error('❌ 全球缓存更新失败:', error);
    }
  }

  /**
   * 更新全球热门股票缓存
   */
  async updateGlobalHotStocksCache() {
    try {
      const globalHotStocks = await this.multiMarketService.getGlobalHotStocks(100);
      await this.cache.cacheGlobalHotStocks(globalHotStocks);
      
    } catch (error) {
      logger.error('❌ 全球热门股票缓存更新失败:', error);
    }
  }

  /**
   * 执行全球健康检查
   */
  async performGlobalHealthCheck() {
    try {
      const healthStatus = await this.multiMarketService.getAllMarketsHealthStatus();
      await this.cache.cacheGlobalHealthStatus(healthStatus);
      
      // 检查是否有不健康的服务
      const unhealthyMarkets = Object.entries(healthStatus.markets)
        .filter(([market, status]) => status.status !== 'healthy')
        .map(([market]) => market);
      
      if (unhealthyMarkets.length > 0) {
        logger.warn(`⚠️ 发现不健康的市场服务: ${unhealthyMarkets.join(', ')}`);
      }
      
    } catch (error) {
      logger.error('❌ 全球健康检查失败:', error);
    }
  }

  /**
   * 清理旧数据
   */
  async cleanupOldData() {
    try {
      logger.info('🧹 开始清理旧数据...');
      
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      
      // 清理所有市场的6个月前的5分钟K线数据
      const service = this.multiMarketService.getMarketService('US'); // 使用任意一个服务的prisma实例
      
      const deleted5m = await service.prisma.factStockKline.deleteMany({
        where: {
          interval: '5m',
          tsOpen: {
            lt: sixMonthsAgo
          }
        }
      });
      
      logger.info(`🧹 清理5分钟K线数据: ${deleted5m.count} 条`);
      
      // 清理过期缓存
      await this.cache.clearCache('expired');
      
      logger.info('🧹 数据清理完成');
      
    } catch (error) {
      logger.error('❌ 数据清理失败:', error);
    }
  }

  /**
   * 获取代理状态
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      activeJobs: Array.from(this.jobs.keys()),
      globalSchedules: Object.keys(this.globalSchedules),
      marketSchedules: Object.keys(this.marketSchedules),
      uptime: this.isRunning ? Date.now() - this.startTime : 0,
      supportedMarkets: this.multiMarketService.getSupportedMarkets()
    };
  }
}

export default MultiMarketAgent;
