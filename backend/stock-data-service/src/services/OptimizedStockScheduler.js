/**
 * 优化的股票数据收集调度器
 * 支持美股、日股、港股的分层抓取策略
 */

import logger from '../logger.js';
import OptimizedStockCollector from './OptimizedStockCollector.js';
import { PrismaClient } from '@prisma/client';

class OptimizedStockScheduler {
  constructor() {
    this.prisma = new PrismaClient();
    this.stockCollector = new OptimizedStockCollector();
    
    this.isRunning = false;
    this.intervals = new Map();
    
    // 市场配置
    this.markets = ['US', 'JP', 'HK'];
    this.tiers = ['core', 'hot'];
    
    // 分层调度配置
    this.scheduleConfig = {
      core: 10 * 60 * 1000,     // 核心股票: 每10分钟
      hot: 30 * 60 * 1000,      // 热门股票: 每30分钟
      indices: 15 * 60 * 1000   // 市场指数: 每15分钟
    };
    
    // 统计信息
    this.stats = {
      startTime: new Date(),
      totalRuns: 0,
      successfulRuns: 0,
      failedRuns: 0,
      marketRuns: {
        US: { total: 0, success: 0, failed: 0 },
        JP: { total: 0, success: 0, failed: 0 },
        HK: { total: 0, success: 0, failed: 0 }
      },
      tierRuns: {
        core: { total: 0, success: 0, failed: 0 },
        hot: { total: 0, success: 0, failed: 0 }
      },
      lastRun: null,
      lastError: null
    };
  }

  /**
   * 启动调度器
   */
  start() {
    if (this.isRunning) {
      logger.warn('⚠️ 优化股票调度器已在运行中');
      return;
    }
    
    logger.info('🚀 启动优化股票数据收集调度器...');
    logger.info('📊 分层抓取策略:');
    logger.info('  - 美股核心 (20个): 每10分钟');
    logger.info('  - 美股热门 (50个): 每30分钟');
    logger.info('  - 日股核心 (20个): 每10分钟');
    logger.info('  - 日股热门 (50个): 每30分钟');
    logger.info('  - 港股核心 (20个): 每10分钟');
    logger.info('  - 港股热门 (50个): 每30分钟');
    logger.info('  - 市场指数: 每15分钟');
    logger.info('  - 预计每天API调用: ~30,000次');
    
    // 启动各层级的定时任务
    this.intervals.set('core', setInterval(
      () => this.runCoreCollection(),
      this.scheduleConfig.core
    ));
    
    this.intervals.set('hot', setInterval(
      () => this.runHotCollection(),
      this.scheduleConfig.hot
    ));
    
    this.intervals.set('indices', setInterval(
      () => this.runIndicesCollection(),
      this.scheduleConfig.indices
    ));
    
    this.isRunning = true;
    logger.success('✅ 优化股票调度器启动完成');
    
    // 立即执行一次核心股票收集
    setTimeout(() => this.runCoreCollection(), 5000);
  }

  /**
   * 停止调度器
   */
  stop() {
    if (!this.isRunning) {
      logger.warn('⚠️ 调度器未在运行');
      return;
    }
    
    logger.info('🛑 停止优化股票调度器...');
    
    this.intervals.forEach((interval, name) => {
      clearInterval(interval);
      logger.info(`⏹️ 停止任务: ${name}`);
    });
    
    this.intervals.clear();
    this.isRunning = false;
    
    logger.success('✅ 优化股票调度器已停止');
  }

  /**
   * 执行核心股票收集
   */
  async runCoreCollection() {
    const taskName = '核心股票收集';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      this.stats.totalRuns++;
      this.stats.tierRuns.core.total++;
      
      const results = [];
      
      // 并行收集所有市场的核心股票
      for (const market of this.markets) {
        try {
          const result = await this.stockCollector.collectMarketTier(market, 'core');
          results.push(result);
          
          if (result.success) {
            this.stats.marketRuns[market].total++;
            this.stats.marketRuns[market].success++;
            this.stats.tierRuns.core.success++;
          } else {
            this.stats.marketRuns[market].total++;
            this.stats.marketRuns[market].failed++;
            this.stats.tierRuns.core.failed++;
          }
        } catch (error) {
          this.stats.marketRuns[market].total++;
          this.stats.marketRuns[market].failed++;
          this.stats.tierRuns.core.failed++;
          logger.error(`❌ ${market}市场核心股票收集失败:`, error.message);
        }
      }
      
      const successCount = results.filter(r => r.success).length;
      const totalCount = results.length;
      
      if (successCount > 0) {
        this.stats.successfulRuns++;
        this.stats.lastRun = new Date();
        this.stats.lastError = null;
        
        logger.success(`✅ ${taskName}完成: ${successCount}/${totalCount} 个市场成功`);
      } else {
        this.stats.failedRuns++;
        this.stats.lastError = '所有市场收集失败';
        
        logger.error(`❌ ${taskName}失败: 所有市场收集失败`);
      }
      
      return { success: successCount > 0, results };
      
    } catch (error) {
      this.stats.failedRuns++;
      this.stats.tierRuns.core.failed++;
      this.stats.lastError = error.message;
      
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 执行热门股票收集
   */
  async runHotCollection() {
    const taskName = '热门股票收集';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      this.stats.totalRuns++;
      this.stats.tierRuns.hot.total++;
      
      const results = [];
      
      // 并行收集所有市场的热门股票
      for (const market of this.markets) {
        try {
          const result = await this.stockCollector.collectMarketTier(market, 'hot');
          results.push(result);
          
          if (result.success) {
            this.stats.marketRuns[market].total++;
            this.stats.marketRuns[market].success++;
            this.stats.tierRuns.hot.success++;
          } else {
            this.stats.marketRuns[market].total++;
            this.stats.marketRuns[market].failed++;
            this.stats.tierRuns.hot.failed++;
          }
        } catch (error) {
          this.stats.marketRuns[market].total++;
          this.stats.marketRuns[market].failed++;
          this.stats.tierRuns.hot.failed++;
          logger.error(`❌ ${market}市场热门股票收集失败:`, error.message);
        }
      }
      
      const successCount = results.filter(r => r.success).length;
      const totalCount = results.length;
      
      if (successCount > 0) {
        this.stats.successfulRuns++;
        this.stats.lastRun = new Date();
        this.stats.lastError = null;
        
        logger.success(`✅ ${taskName}完成: ${successCount}/${totalCount} 个市场成功`);
      } else {
        this.stats.failedRuns++;
        this.stats.lastError = '所有市场收集失败';
        
        logger.error(`❌ ${taskName}失败: 所有市场收集失败`);
      }
      
      return { success: successCount > 0, results };
      
    } catch (error) {
      this.stats.failedRuns++;
      this.stats.tierRuns.hot.failed++;
      this.stats.lastError = error.message;
      
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 执行市场指数收集
   */
  async runIndicesCollection() {
    const taskName = '市场指数收集';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      this.stats.totalRuns++;
      
      const results = [];
      
      // 并行收集所有市场的指数
      for (const market of this.markets) {
        try {
          const indexData = await this.stockCollector.fetchMarketIndices(market);
          if (indexData.length > 0) {
            await this.stockCollector.saveStockData(indexData);
            results.push({ market, success: true, count: indexData.length });
            logger.success(`✅ ${market}市场指数收集完成: ${indexData.length} 个指数`);
          } else {
            results.push({ market, success: false, error: '未获取到指数数据' });
            logger.warn(`⚠️ ${market}市场未获取到指数数据`);
          }
        } catch (error) {
          results.push({ market, success: false, error: error.message });
          logger.error(`❌ ${market}市场指数收集失败:`, error.message);
        }
      }
      
      const successCount = results.filter(r => r.success).length;
      const totalCount = results.length;
      
      if (successCount > 0) {
        this.stats.successfulRuns++;
        this.stats.lastRun = new Date();
        this.stats.lastError = null;
        
        logger.success(`✅ ${taskName}完成: ${successCount}/${totalCount} 个市场成功`);
      } else {
        this.stats.failedRuns++;
        this.stats.lastError = '所有市场指数收集失败';
        
        logger.error(`❌ ${taskName}失败: 所有市场指数收集失败`);
      }
      
      return { success: successCount > 0, results };
      
    } catch (error) {
      this.stats.failedRuns++;
      this.stats.lastError = error.message;
      
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 获取调度器状态
   */
  getStatus() {
    const uptime = Date.now() - this.stats.startTime.getTime();
    const successRate = this.stats.totalRuns > 0 ? 
      (this.stats.successfulRuns / this.stats.totalRuns * 100).toFixed(2) : 0;
    
    return {
      isRunning: this.isRunning,
      uptime: Math.floor(uptime / 1000 / 60), // 分钟
      stats: {
        ...this.stats,
        successRate: `${successRate}%`
      },
      marketStats: Object.keys(this.stats.marketRuns).map(market => ({
        market,
        ...this.stats.marketRuns[market],
        successRate: this.stats.marketRuns[market].total > 0 ? 
          (this.stats.marketRuns[market].success / this.stats.marketRuns[market].total * 100).toFixed(2) + '%' : '0%'
      })),
      tierStats: Object.keys(this.stats.tierRuns).map(tier => ({
        tier,
        ...this.stats.tierRuns[tier],
        successRate: this.stats.tierRuns[tier].total > 0 ? 
          (this.stats.tierRuns[tier].success / this.stats.tierRuns[tier].total * 100).toFixed(2) + '%' : '0%'
      })),
      scheduleConfig: Object.keys(this.scheduleConfig).reduce((acc, key) => {
        acc[key] = `${this.scheduleConfig[key] / 1000 / 60} 分钟`;
        return acc;
      }, {}),
      collectorStats: this.stockCollector.getStats()
    };
  }

  /**
   * 手动触发指定市场层级收集
   */
  async triggerMarketTier(market, tier) {
    logger.info(`🔧 手动触发${market}市场${tier}层级收集`);
    return await this.stockCollector.collectMarketTier(market, tier);
  }

  /**
   * 获取API使用统计
   */
  getApiUsageStats() {
    const collectorStats = this.stockCollector.getStats();
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const hoursElapsed = (now - startOfDay) / (1000 * 60 * 60);
    
    const dailyUsage = collectorStats.apiUsage.total;
    const hourlyUsage = hoursElapsed > 0 ? dailyUsage / hoursElapsed : 0;
    const projectedDaily = hourlyUsage * 24;
    
    return {
      current: {
        total: dailyUsage,
        successful: collectorStats.apiUsage.successful,
        failed: collectorStats.apiUsage.failed,
        successRate: collectorStats.apiUsage.successRate
      },
      projected: {
        daily: Math.round(projectedDaily),
        remaining: Math.max(0, 100000 - projectedDaily),
        utilization: Math.min(100, (projectedDaily / 100000 * 100).toFixed(2)) + '%'
      },
      marketBreakdown: collectorStats.marketBreakdown
    };
  }

  /**
   * 清理资源
   */
  async cleanup() {
    this.stop();
    await this.stockCollector.cleanup();
    await this.prisma.$disconnect();
    logger.info('🧹 OptimizedStockScheduler 资源清理完成');
  }
}

export default OptimizedStockScheduler;
