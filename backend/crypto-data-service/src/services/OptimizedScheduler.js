/**
 * 优化的数据收集调度器
 * 实现分层抓取策略，充分利用API限制
 */

import logger from '../utils/logger.js';
import OptimizedCryptoCollector from './OptimizedCryptoCollector.js';
import { PrismaClient } from '@prisma/client';

class OptimizedScheduler {
  constructor() {
    this.prisma = new PrismaClient();
    this.cryptoCollector = new OptimizedCryptoCollector();
    
    this.isRunning = false;
    this.intervals = new Map();
    
    // 分层调度配置
    this.scheduleConfig = {
      core: 5 * 60 * 1000,      // 核心币种: 每5分钟
      hot: 15 * 60 * 1000,      // 热门币种: 每15分钟
      emerging: 30 * 60 * 1000  // 新兴币种: 每30分钟
    };
    
    // 统计信息
    this.stats = {
      startTime: new Date(),
      totalRuns: 0,
      successfulRuns: 0,
      failedRuns: 0,
      tierRuns: {
        core: { total: 0, success: 0, failed: 0 },
        hot: { total: 0, success: 0, failed: 0 },
        emerging: { total: 0, success: 0, failed: 0 }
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
      logger.warn('⚠️ 优化调度器已在运行中');
      return;
    }
    
    logger.info('🚀 启动优化数据收集调度器...');
    logger.info('📊 分层抓取策略:');
    logger.info('  - 核心币种 (20个): 每5分钟');
    logger.info('  - 热门币种 (50个): 每15分钟');
    logger.info('  - 新兴币种 (50个): 每30分钟');
    logger.info('  - 预计每天API调用: ~50,000次');
    
    // 启动各层级的定时任务
    this.intervals.set('core', setInterval(
      () => this.runTierCollection('core'),
      this.scheduleConfig.core
    ));
    
    this.intervals.set('hot', setInterval(
      () => this.runTierCollection('hot'),
      this.scheduleConfig.hot
    ));
    
    this.intervals.set('emerging', setInterval(
      () => this.runTierCollection('emerging'),
      this.scheduleConfig.emerging
    ));
    
    this.isRunning = true;
    logger.success('✅ 优化调度器启动完成');
    
    // 立即执行一次核心币种收集
    setTimeout(() => this.runTierCollection('core'), 5000);
  }

  /**
   * 停止调度器
   */
  stop() {
    if (!this.isRunning) {
      logger.warn('⚠️ 调度器未在运行');
      return;
    }
    
    logger.info('🛑 停止优化调度器...');
    
    this.intervals.forEach((interval, name) => {
      clearInterval(interval);
      logger.info(`⏹️ 停止任务: ${name}`);
    });
    
    this.intervals.clear();
    this.isRunning = false;
    
    logger.success('✅ 优化调度器已停止');
  }

  /**
   * 执行指定层级的收集
   */
  async runTierCollection(tier) {
    const taskName = `${tier}层级收集`;
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      this.stats.totalRuns++;
      this.stats.tierRuns[tier].total++;
      
      const result = await this.cryptoCollector.collectTier(tier);
      
      if (result.success) {
        this.stats.successfulRuns++;
        this.stats.tierRuns[tier].success++;
        this.stats.lastRun = new Date();
        this.stats.lastError = null;
        
        logger.success(`✅ ${taskName}完成: ${result.count} 条数据 [耗时: ${result.duration}ms]`);
      } else {
        this.stats.failedRuns++;
        this.stats.tierRuns[tier].failed++;
        this.stats.lastError = result.error;
        
        logger.error(`❌ ${taskName}失败: ${result.error}`);
      }
      
      return result;
      
    } catch (error) {
      this.stats.failedRuns++;
      this.stats.tierRuns[tier].failed++;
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
      collectorStats: this.cryptoCollector.getStats()
    };
  }

  /**
   * 手动触发指定层级收集
   */
  async triggerTier(tier) {
    logger.info(`🔧 手动触发${tier}层级收集`);
    return await this.runTierCollection(tier);
  }

  /**
   * 获取API使用统计
   */
  getApiUsageStats() {
    const collectorStats = this.cryptoCollector.getStats();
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
      tierBreakdown: collectorStats.tierBreakdown
    };
  }

  /**
   * 清理资源
   */
  async cleanup() {
    this.stop();
    await this.cryptoCollector.cleanup();
    await this.prisma.$disconnect();
    logger.info('🧹 OptimizedScheduler 资源清理完成');
  }
}

export default OptimizedScheduler;
