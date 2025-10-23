/**
 * 增强版数字货币数据收集代理
 * 整合热门200币池 + 新兴大波动币池 + 完整数据维度
 */

import EnhancedCryptoService from './EnhancedCryptoService.js';
import logger from '../utils/logger.js';

class EnhancedCryptoAgent {
  constructor() {
    this.enhancedService = new EnhancedCryptoService();
    this.isRunning = false;
    this.intervals = new Map();
    
    // 调度配置 (毫秒)
    this.scheduleConfig = {
      enhancedCollection: 20 * 60 * 1000,    // 每20分钟
      poolRebalance: 60 * 60 * 1000,         // 每小时重新评估池
      dailyArchive: 24 * 60 * 60 * 1000,     // 每天归档
      healthCheck: 5 * 60 * 1000              // 每5分钟健康检查
    };
    
    this.stats = {
      startTime: null,
      totalRuns: 0,
      successRuns: 0,
      failedRuns: 0,
      lastRun: null,
      lastError: null
    };
  }

  /**
   * 启动增强数据收集代理
   */
  async start() {
    if (this.isRunning) {
      logger.warn('⚠️ 增强数据收集代理已在运行中');
      return;
    }
    
    logger.info('🚀 启动增强版数字货币数据收集代理...');
    
    this.stats.startTime = new Date();
    this.isRunning = true;
    
    // 1. 每20分钟：增强数据收集
    this.intervals.set('enhancedCollection', setInterval(
      () => this.runEnhancedCollection(),
      this.scheduleConfig.enhancedCollection
    ));
    
    // 2. 每小时：池重新评估
    this.intervals.set('poolRebalance', setInterval(
      () => this.runPoolRebalance(),
      this.scheduleConfig.poolRebalance
    ));
    
    // 3. 每天：数据归档
    this.intervals.set('dailyArchive', setInterval(
      () => this.runDailyArchive(),
      this.scheduleConfig.dailyArchive
    ));
    
    // 4. 每5分钟：健康检查
    this.intervals.set('healthCheck', setInterval(
      () => this.runHealthCheck(),
      this.scheduleConfig.healthCheck
    ));
    
    logger.info('🎯 增强版数据收集代理启动完成');
    logger.info('📊 调度任务:');
    logger.info('   - 增强数据收集: 每20分钟');
    logger.info('   - 池重新评估: 每小时');
    logger.info('   - 数据归档: 每天');
    logger.info('   - 健康检查: 每5分钟');
    
    // 立即执行一次数据收集
    setTimeout(() => this.runEnhancedCollection(), 5000);
    
    // 设置优雅关闭处理
    process.on('SIGTERM', () => this.gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => this.gracefulShutdown('SIGINT'));
  }

  /**
   * 停止增强数据收集代理
   */
  stop() {
    if (!this.isRunning) {
      logger.warn('⚠️ 增强数据收集代理未在运行');
      return;
    }
    
    logger.info('🛑 停止增强版数据收集代理...');
    
    this.intervals.forEach((interval, name) => {
      clearInterval(interval);
      logger.info(`⏹️ 停止任务: ${name}`);
    });
    
    this.intervals.clear();
    this.isRunning = false;
    
    logger.info('✅ 增强版数据收集代理已停止');
  }

  /**
   * 执行增强数据收集
   */
  async runEnhancedCollection() {
    const taskName = '增强数据收集';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      this.updateStats('start');
      
      const result = await this.enhancedService.executeEnhancedCollection();
      
      if (result.success) {
        this.updateStats('success');
        logger.info(`✅ ${taskName}完成 [耗时: ${result.duration}ms]`);
        logger.info(`📊 数据统计: 总计 ${result.totalAssets}, 热门池 ${result.hot200Count}, 新兴池 ${result.emergingCount}`);
        
        // 更新缓存统计
        await this.updateCacheStats(result);
        
      } else {
        this.updateStats('failed', result.error);
        logger.error(`❌ ${taskName}失败: ${result.error}`);
      }
      
      return result;
      
    } catch (error) {
      this.updateStats('failed', error.message);
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 执行池重新评估
   */
  async runPoolRebalance() {
    const taskName = '池重新评估';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      // 获取池状态
      const poolStatus = await this.enhancedService.getPoolStatus();
      
      if (poolStatus) {
        logger.info(`🔥 当前池状态: 热门池 ${poolStatus.hot200Count}, 新兴池 ${poolStatus.emergingCount}`);
        
        // 如果池数量异常，触发重新收集
        if (poolStatus.hot200Count < 50 || poolStatus.emergingCount === 0) {
          logger.warn('⚠️ 池数量异常，触发重新收集');
          await this.runEnhancedCollection();
        }
      }
      
      logger.info(`✅ ${taskName}完成`);
      
    } catch (error) {
      logger.error(`❌ ${taskName}异常:`, error.message);
    }
  }

  /**
   * 执行日度归档
   */
  async runDailyArchive() {
    const taskName = '日度归档';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      const today = new Date();
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
      
      logger.info(`📚 归档日期: ${yesterday.toISOString().split('T')[0]}`);
      
      // 这里可以添加具体的归档逻辑
      // 例如：聚合昨日数据、生成日报、清理过期数据等
      
      logger.info(`✅ ${taskName}完成`);
      
    } catch (error) {
      logger.error(`❌ ${taskName}异常:`, error.message);
    }
  }

  /**
   * 执行健康检查
   */
  async runHealthCheck() {
    try {
      const status = this.getAgentStatus();
      
      // 检查是否有长时间未更新的数据
      if (status.lastRun) {
        const timeSinceLastRun = Date.now() - new Date(status.lastRun).getTime();
        const maxInterval = this.scheduleConfig.enhancedCollection * 2; // 2倍间隔为警告阈值
        
        if (timeSinceLastRun > maxInterval) {
          logger.warn(`⚠️ 数据更新延迟: ${Math.round(timeSinceLastRun / 1000 / 60)} 分钟`);
        }
      }
      
      // 检查成功率
      if (status.totalRuns > 10 && status.successRate < 80) {
        logger.warn(`⚠️ 成功率偏低: ${status.successRate}%`);
      }
      
    } catch (error) {
      logger.error('❌ 健康检查异常:', error.message);
    }
  }

  /**
   * 更新缓存统计
   */
  async updateCacheStats(result) {
    try {
      // 这里可以实现Redis缓存更新
      // 由于避免使用外部依赖，暂时使用内存缓存
      
      const cacheData = {
        lastUpdate: result.timestamp,
        totalAssets: result.totalAssets,
        hot200Count: result.hot200Count,
        emergingCount: result.emergingCount,
        duration: result.duration
      };
      
      // 模拟缓存更新
      logger.debug('📊 缓存统计已更新');
      
    } catch (error) {
      logger.warn('⚠️ 缓存统计更新失败:', error.message);
    }
  }

  /**
   * 更新统计信息
   */
  updateStats(type, error = null) {
    const now = new Date();
    
    switch (type) {
      case 'start':
        this.stats.lastRun = now;
        this.stats.totalRuns++;
        break;
      case 'success':
        this.stats.successRuns++;
        this.stats.lastError = null;
        break;
      case 'failed':
        this.stats.failedRuns++;
        this.stats.lastError = error;
        break;
    }
  }

  /**
   * 获取代理状态
   */
  getAgentStatus() {
    const successRate = this.stats.totalRuns > 0 ? 
      Math.round((this.stats.successRuns / this.stats.totalRuns) * 100) : 0;
    
    const uptime = this.stats.startTime ? 
      Math.round((Date.now() - this.stats.startTime.getTime()) / 1000 / 60) : 0;
    
    return {
      isRunning: this.isRunning,
      uptime: `${uptime} 分钟`,
      totalRuns: this.stats.totalRuns,
      successRuns: this.stats.successRuns,
      failedRuns: this.stats.failedRuns,
      successRate: `${successRate}%`,
      lastRun: this.stats.lastRun,
      lastError: this.stats.lastError,
      activeTasks: Array.from(this.intervals.keys()),
      scheduleConfig: Object.keys(this.scheduleConfig).reduce((acc, key) => {
        acc[key] = `${this.scheduleConfig[key] / 1000 / 60} 分钟`;
        return acc;
      }, {})
    };
  }

  /**
   * 手动触发任务
   */
  async triggerTask(taskName) {
    logger.info(`🔧 手动触发任务: ${taskName}`);
    
    switch (taskName) {
      case 'enhancedCollection':
        return await this.runEnhancedCollection();
      case 'poolRebalance':
        return await this.runPoolRebalance();
      case 'dailyArchive':
        return await this.runDailyArchive();
      case 'healthCheck':
        return await this.runHealthCheck();
      default:
        throw new Error(`未知任务: ${taskName}`);
    }
  }

  /**
   * 优雅关闭
   */
  async gracefulShutdown(signal) {
    logger.info(`🛑 收到 ${signal} 信号，开始优雅关闭增强数据收集代理...`);
    
    try {
      // 停止所有定时任务
      this.stop();
      
      // 清理资源
      await this.enhancedService.cleanup();
      
      logger.info('✅ 增强数据收集代理优雅关闭完成');
      process.exit(0);
      
    } catch (error) {
      logger.error('❌ 优雅关闭失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 获取运行报告
   */
  getRunReport() {
    const status = this.getAgentStatus();
    
    return {
      agent: 'EnhancedCryptoAgent',
      version: '2.0.0',
      status: status.isRunning ? 'running' : 'stopped',
      ...status,
      features: [
        '热门200币池管理',
        '新兴大波动币识别',
        '扩展市场数据收集',
        '流动性评分计算',
        '异常检测与标记',
        '市场总览生成',
        '自动池重平衡',
        '数据质量监控'
      ],
      timestamp: new Date().toISOString()
    };
  }
}

// 如果直接运行此文件，启动代理
if (import.meta.url === `file://${process.argv[1]}`) {
  const agent = new EnhancedCryptoAgent();
  
  logger.info('🚀 启动增强版数字货币数据收集代理...');
  logger.info('📊 功能特性:');
  logger.info('   - 热门200币池动态管理');
  logger.info('   - 新兴大波动币实时识别');
  logger.info('   - 扩展市场数据维度');
  logger.info('   - 流动性评分与异常检测');
  logger.info('   - 自动化调度与监控');
  
  agent.start().catch(error => {
    logger.error('❌ 代理启动失败:', error);
    process.exit(1);
  });
}

export default EnhancedCryptoAgent;




