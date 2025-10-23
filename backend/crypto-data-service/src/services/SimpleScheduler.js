/**
 * 简化的任务调度器 - 不依赖外部包
 */

import CryptoDataCollector from './CryptoDataCollector.js';
import logger from '../utils/logger.js';

class SimpleScheduler {
  constructor() {
    this.collector = new CryptoDataCollector();
    this.isRunning = false;
    this.intervalId = null;
    this.collectInterval = 20 * 60 * 1000; // 20分钟
    this.lastCollectionTime = 0;
    this.stats = {
      totalRuns: 0,
      successRuns: 0,
      failedRuns: 0,
      lastRunTime: null,
      lastRunStatus: null
    };
  }

  /**
   * 启动调度器
   */
  async start() {
    if (this.isRunning) {
      logger.warn('⚠️ 调度器已在运行中');
      return;
    }

    logger.info('🚀 启动数字货币数据调度器...');
    
    try {
      // 立即执行一次数据收集
      await this.executeCollection();
      
      // 设置定时任务
      this.intervalId = setInterval(() => {
        this.executeCollection().catch(error => {
          logger.error('❌ 定时任务执行失败:', error);
        });
      }, this.collectInterval);
      
      this.isRunning = true;
      logger.success(`✅ 调度器启动成功 - 每${this.collectInterval / 60000}分钟执行一次`);
      
    } catch (error) {
      logger.error('❌ 调度器启动失败:', error);
      throw error;
    }
  }

  /**
   * 停止调度器
   */
  async stop() {
    if (!this.isRunning) {
      logger.warn('⚠️ 调度器未在运行');
      return;
    }

    logger.info('🛑 停止数字货币数据调度器...');
    
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    
    await this.collector.cleanup();
    this.isRunning = false;
    
    logger.success('✅ 调度器已停止');
  }

  /**
   * 执行数据收集
   */
  async executeCollection() {
    const now = Date.now();
    
    // 防止重复执行
    if (now - this.lastCollectionTime < 60000) { // 1分钟内不重复执行
      logger.debug('⏳ 跳过重复执行');
      return;
    }
    
    this.lastCollectionTime = now;
    this.stats.totalRuns++;
    this.stats.lastRunTime = new Date();
    
    logger.info(`📊 执行第 ${this.stats.totalRuns} 次数据收集...`);
    
    try {
      const result = await this.collector.collectData();
      
      if (result.success) {
        this.stats.successRuns++;
        this.stats.lastRunStatus = 'success';
        logger.success(`✅ 第 ${this.stats.totalRuns} 次收集成功`);
      } else {
        this.stats.failedRuns++;
        this.stats.lastRunStatus = 'failed';
        logger.error(`❌ 第 ${this.stats.totalRuns} 次收集失败: ${result.error}`);
      }
      
      return result;
      
    } catch (error) {
      this.stats.failedRuns++;
      this.stats.lastRunStatus = 'error';
      logger.error(`💥 第 ${this.stats.totalRuns} 次收集异常:`, error);
      throw error;
    }
  }

  /**
   * 手动触发收集
   */
  async triggerCollection() {
    logger.info('🎯 手动触发数据收集...');
    return await this.executeCollection();
  }

  /**
   * 获取调度器状态
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      collectInterval: this.collectInterval,
      stats: this.stats,
      nextRunIn: this.isRunning ? 
        Math.max(0, this.collectInterval - (Date.now() - this.lastCollectionTime)) : null
    };
  }

  /**
   * 获取系统健康状态
   */
  async getHealthStatus() {
    const schedulerStatus = this.getStatus();
    const collectorStatus = await this.collector.getStatus();
    
    const isHealthy = schedulerStatus.isRunning && 
                     collectorStatus && 
                     collectorStatus.dataAge !== null && 
                     collectorStatus.dataAge < 30; // 30分钟内有数据更新
    
    return {
      healthy: isHealthy,
      scheduler: schedulerStatus,
      collector: collectorStatus,
      timestamp: new Date().toISOString()
    };
  }
}

export default SimpleScheduler;
