/**
 * 数据收集调度器
 * 负责定时抓取多市场股票数据并缓存到数据库
 */

import cron from 'node-cron';
import { PrismaClient } from '@prisma/client';
import SimpleMultiMarketService from './SimpleMultiMarketService.js';
import logger from '../logger.js';

class DataCollectionScheduler {
  constructor() {
    this.multiMarketService = new SimpleMultiMarketService();
    this.isRunning = false;
    this.currentTask = null;
    this.statistics = {
      totalRuns: 0,
      successfulRuns: 0,
      failedRuns: 0,
      lastRunTime: null,
      lastSuccessTime: null,
      lastError: null,
      stocksProcessed: 0,
      marketsProcessed: 0,
      apiCallsToday: 0
    };
    
    // 支持的市场和对应的测试股票 - 基于EODHD付费版优化
    this.marketConfig = {
      US: {
        name: '美股',
        testSymbols: ['AAPL', 'MSFT', 'GOOGL', 'TSLA', 'AMZN', 'NVDA', 'META', 'NFLX', 'AMD', 'INTC', 'ADBE', 'CRM', 'ORCL', 'QCOM', 'AVGO'],
        batchSize: 15, // 增加批次大小
        enabled: true,
        dailyCallLimit: 30000 // 每日调用分配
      },
      JP: {
        name: '日股', 
        testSymbols: ['7203', '6758', '9984', '6861', '8306', '9432', '4063', '6367', '7974', '4519', '6098', '4755', '2914', '9983', '4661'],
        batchSize: 12,
        enabled: true,
        dailyCallLimit: 20000
      },
      HK: {
        name: '港股',
        testSymbols: ['0700', '0005', '1299', '0939', '1398', '3988', '0388', '2318', '1810', '0883', '1024', '2020', '1211', '0175', '0027'],
        batchSize: 12,
        enabled: true,
        dailyCallLimit: 15000
      },
      CN: {
        name: 'A股',
        testSymbols: ['000001', '000002', '002415', '002594', '300750', '300015', '000858', '002230', '300059', '000725', '600036', '600519', '000858', '002304', '300142'],
        batchSize: 15,
        enabled: false, // 暂时禁用A股数据收集
        dailyCallLimit: 25000
      }
    };
  }

  /**
   * 启动调度器
   */
  start() {
    logger.info('🚀 启动数据收集调度器...');
    
    // 每5分钟执行一次数据收集 (优化后)
    this.currentTask = cron.schedule('*/5 * * * *', async () => {
      await this.runDataCollection();
    }, {
      scheduled: false,
      timezone: 'Asia/Shanghai'
    });
    
    // 启动定时任务
    this.currentTask.start();
    this.isRunning = true;
    
    logger.info('✅ 数据收集调度器已启动 - 每5分钟执行一次 (优化后)');
    logger.info('📅 下次执行时间: ' + this.getNextRunTime());
    
    // 立即执行一次数据收集
    setTimeout(() => {
      this.runDataCollection();
    }, 3000); // 3秒后开始第一次收集 (优化启动时间)
  }

  /**
   * 停止调度器
   */
  stop() {
    if (this.currentTask) {
      this.currentTask.stop();
      this.currentTask = null;
    }
    this.isRunning = false;
    logger.info('🛑 数据收集调度器已停止');
  }

  /**
   * 执行数据收集
   */
  async runDataCollection() {
    if (this.isCollecting) {
      logger.warn('⚠️ 数据收集正在进行中，跳过本次执行');
      return;
    }

    this.isCollecting = true;
    const startTime = new Date();
    
    logger.info('📊 开始数据收集任务...');
    logger.info(`🕒 开始时间: ${startTime.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`);
    
    try {
      this.statistics.totalRuns++;
      this.statistics.lastRunTime = startTime;
      
      let totalStocksProcessed = 0;
      let marketsProcessed = 0;
      
      // 遍历所有启用的市场
      for (const [marketCode, config] of Object.entries(this.marketConfig)) {
        if (!config.enabled) {
          logger.info(`⏭️ 跳过市场: ${config.name} (已禁用)`);
          continue;
        }
        
        logger.info(`\n🌍 开始处理市场: ${config.name} (${marketCode})`);
        
        try {
          const marketService = this.multiMarketService.getService(marketCode);
          const stocksProcessed = await this.collectMarketData(marketService, marketCode, config);
          
          totalStocksProcessed += stocksProcessed;
          marketsProcessed++;
          
          logger.info(`✅ ${config.name} 数据收集完成: ${stocksProcessed} 只股票`);
          
        } catch (error) {
          logger.error(`❌ ${config.name} 数据收集失败:`, error);
        }
        
        // 市场间等待，EODHD付费版可以更快
        await this.sleep(1000);
      }
      
      const endTime = new Date();
      const duration = endTime - startTime;
      
      // 更新统计信息
      this.statistics.successfulRuns++;
      this.statistics.lastSuccessTime = endTime;
      this.statistics.stocksProcessed += totalStocksProcessed;
      this.statistics.marketsProcessed += marketsProcessed;
      
      // 获取API使用统计
      const apiStats = this.getApiUsageStats();
      
      logger.info('\n🎉 数据收集任务完成!');
      logger.info(`📊 统计信息:`);
      logger.info(`  - 处理市场: ${marketsProcessed} 个`);
      logger.info(`  - 处理股票: ${totalStocksProcessed} 只`);
      logger.info(`  - 耗时: ${Math.round(duration / 1000)} 秒`);
      logger.info(`  - 完成时间: ${endTime.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`);
      logger.info(`📊 EODHD API使用: ${apiStats.totalCalls}/100000 (${apiStats.usagePercent}%)`);
      logger.info(`📅 下次执行时间: ${this.getNextRunTime()}`);
      
    } catch (error) {
      this.statistics.failedRuns++;
      this.statistics.lastError = error.message;
      
      logger.error('❌ 数据收集任务失败:', error);
      logger.error('📅 下次执行时间:', this.getNextRunTime());
      
    } finally {
      this.isCollecting = false;
    }
  }

  /**
   * 收集单个市场的数据
   */
  async collectMarketData(marketService, marketCode, config) {
    const symbols = config.testSymbols;
    let successCount = 0;
    
    logger.info(`📈 开始收集 ${symbols.length} 只股票的数据...`);
    
    // 分批处理股票
    for (let i = 0; i < symbols.length; i += config.batchSize) {
      const batch = symbols.slice(i, i + config.batchSize);
      
      logger.info(`📦 处理批次 ${Math.floor(i / config.batchSize) + 1}: ${batch.join(', ')}`);
      
      // 并发处理批次内的股票
      const batchPromises = batch.map(async (symbol) => {
        try {
          await this.collectStockData(marketService, symbol, marketCode);
          return { symbol, success: true };
        } catch (error) {
          logger.error(`❌ ${symbol} 数据收集失败:`, error);
          return { symbol, success: false, error: error.message };
        }
      });
      
      const batchResults = await Promise.all(batchPromises);
      const batchSuccessCount = batchResults.filter(r => r.success).length;
      successCount += batchSuccessCount;
      
      logger.info(`✅ 批次完成: ${batchSuccessCount}/${batch.length} 成功`);
      
      // 批次间等待，EODHD付费版可以更快
      if (i + config.batchSize < symbols.length) {
        await this.sleep(800);
      }
    }
    
    return successCount;
  }

  /**
   * 收集单只股票的数据
   */
  async collectStockData(marketService, symbol, marketCode) {
    logger.info(`📊 收集股票数据: ${symbol}`);
    
    try {
      // 1. 获取实时数据
      const realTimeData = await marketService.fetchRealTimeData(symbol);
      
      // 2. 保存股票快照到数据库
      await marketService.saveStockSnapshot(realTimeData);
      
      // 3. 获取历史数据 (最近5天)
      const historicalData = await marketService.fetchHistoricalData(symbol, '5d', 'd');
      
      // 4. 保存K线数据
      if (historicalData && historicalData.klines.length > 0) {
        await marketService.saveStockKlines(historicalData, '1d');
        
        // 5. 计算技术指标 (如果有足够的数据)
        if (historicalData.klines.length >= 20) {
          await marketService.calculateAndSaveTechnicals(historicalData);
        }
      }
      
      logger.info(`✅ ${symbol} 数据收集完成`);
      
    } catch (error) {
      logger.error(`❌ ${symbol} 数据收集失败:`, error);
      throw error;
    }
  }

  /**
   * 获取下次执行时间
   */
  getNextRunTime() {
    const now = new Date();
    const minutes = now.getMinutes();
    const nextMinutes = Math.ceil(minutes / 20) * 20;
    
    const nextRun = new Date(now);
    if (nextMinutes >= 60) {
      nextRun.setHours(nextRun.getHours() + 1);
      nextRun.setMinutes(0);
    } else {
      nextRun.setMinutes(nextMinutes);
    }
    nextRun.setSeconds(0);
    nextRun.setMilliseconds(0);
    
    return nextRun.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
  }

  /**
   * 获取API使用统计
   */
  getApiUsageStats() {
    let totalCalls = 0;
    const marketStats = {};
    
    // 从各市场服务获取API统计
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      try {
        const service = this.multiMarketService.getService(marketCode);
        const stats = service.eodhdService.getApiStats();
        marketStats[marketCode] = stats;
        totalCalls += stats.marketCounts[marketCode] || 0;
      } catch (error) {
        marketStats[marketCode] = { error: error.message };
      }
    }
    
    return {
      totalCalls,
      usagePercent: ((totalCalls / 100000) * 100).toFixed(2),
      remaining: 100000 - totalCalls,
      marketBreakdown: marketStats
    };
  }

  /**
   * 获取统计信息
   */
  getStatistics() {
    const apiStats = this.getApiUsageStats();
    
    return {
      ...this.statistics,
      isRunning: this.isRunning,
      isCollecting: this.isCollecting || false,
      nextRunTime: this.getNextRunTime(),
      uptime: this.statistics.lastRunTime ? Date.now() - this.statistics.lastRunTime.getTime() : 0,
      apiUsage: apiStats
    };
  }

  /**
   * 手动触发数据收集
   */
  async triggerCollection() {
    if (this.isCollecting) {
      throw new Error('数据收集正在进行中，请稍后再试');
    }
    
    logger.info('🔄 手动触发数据收集...');
    await this.runDataCollection();
  }

  /**
   * 更新市场配置
   */
  updateMarketConfig(marketCode, config) {
    if (this.marketConfig[marketCode]) {
      this.marketConfig[marketCode] = { ...this.marketConfig[marketCode], ...config };
      logger.info(`✅ 市场配置已更新: ${marketCode}`);
    } else {
      throw new Error(`未知的市场代码: ${marketCode}`);
    }
  }

  /**
   * 启用/禁用市场
   */
  toggleMarket(marketCode, enabled) {
    if (this.marketConfig[marketCode]) {
      this.marketConfig[marketCode].enabled = enabled;
      logger.info(`${enabled ? '✅ 启用' : '❌ 禁用'} 市场: ${this.marketConfig[marketCode].name}`);
    } else {
      throw new Error(`未知的市场代码: ${marketCode}`);
    }
  }

  /**
   * 睡眠函数
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 清理资源
   */
  async cleanup() {
    this.stop();
    if (this.multiMarketService) {
      await this.multiMarketService.cleanup();
    }
    logger.info('🧹 数据收集调度器资源清理完成');
  }
}

export default DataCollectionScheduler;
