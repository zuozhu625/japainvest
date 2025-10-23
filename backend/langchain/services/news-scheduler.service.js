/**
 * 新闻调度服务
 * 每20分钟自动执行新闻抓取任务
 */

import schedule from 'node-schedule';
import { CryptoNewsAgent } from '../agents/crypto-news-agent.js';
import { logger } from '../../src/utils/logger.js';

class NewsSchedulerService {
  constructor() {
    this.agent = new CryptoNewsAgent();
    this.job = null;
    this.isRunning = false;
    this.lastRun = null;
    this.nextRun = null;
    this.runHistory = [];
    
    logger.info('NewsSchedulerService 初始化完成');
  }

  /**
   * 启动定时任务（每30分钟）
   */
  start() {
    if (this.job) {
      logger.warn('调度器已在运行中');
      return;
    }

    // 每30分钟执行一次: */30 * * * *
    // 或者使用更精确的时间点: 0,30 * * * *
    this.job = schedule.scheduleJob('*/30 * * * *', async () => {
      await this.runTask();
    });

    logger.info('✅ 新闻调度器已启动 - 每30分钟执行一次');
    logger.info(`下次执行时间: ${this.job.nextInvocation()}`);
    
    // 立即执行一次（可选）
    if (process.env.RUN_IMMEDIATELY === 'true') {
      setTimeout(() => this.runTask(), 5000);
    }
  }

  /**
   * 停止定时任务
   */
  stop() {
    if (this.job) {
      this.job.cancel();
      this.job = null;
      logger.info('新闻调度器已停止');
    }
  }

  /**
   * 执行任务
   */
  async runTask() {
    if (this.isRunning) {
      logger.warn('⚠️ 上一个任务仍在运行中，跳过本次执行');
      return;
    }

    this.isRunning = true;
    this.lastRun = new Date();
    this.nextRun = this.job ? this.job.nextInvocation() : null;

    try {
      logger.info('🚀 开始执行新闻抓取任务');
      
      const result = await this.agent.run();
      
      // 记录运行历史
      this.addToHistory({
        timestamp: new Date(),
        success: true,
        duration: result.duration,
        stats: result.stats,
        batchId: result.batchId
      });

      // 检查告警条件
      this.checkAlerts(result.stats);

      logger.info('✅ 新闻抓取任务执行完成');
      logger.info(`下次执行时间: ${this.nextRun}`);

    } catch (error) {
      logger.error('❌ 新闻抓取任务执行失败:', error);
      
      this.addToHistory({
        timestamp: new Date(),
        success: false,
        error: error.message
      });

      // 发送告警
      this.sendAlert('任务执行失败', error.message);

    } finally {
      this.isRunning = false;
    }
  }

  /**
   * 手动触发任务
   */
  async triggerManually() {
    logger.info('📌 手动触发新闻抓取任务');
    await this.runTask();
  }

  /**
   * 检查告警条件
   */
  checkAlerts(stats) {
    // 检查连续两轮无新稿入库
    if (stats.success === 0) {
      const recentFailures = this.runHistory
        .slice(-2)
        .filter(h => h.stats && h.stats.success === 0);
      
      if (recentFailures.length >= 2) {
        this.sendAlert('连续无新稿入库', '连续2轮无新文章成功入库');
      }
    }

    // 检查失败率>30%
    if (stats.processed > 0) {
      const failureRate = (stats.failed / stats.processed) * 100;
      if (failureRate > 30) {
        this.sendAlert('高失败率', `失败率: ${failureRate.toFixed(2)}%`);
      }
    }

    // 检查重复率异常高
    if (stats.processed > 0) {
      const duplicateRate = (stats.duplicate / stats.processed) * 100;
      if (duplicateRate > 80) {
        this.sendAlert('高重复率', `重复率: ${duplicateRate.toFixed(2)}%`);
      }
    }
  }

  /**
   * 发送告警
   */
  sendAlert(title, message) {
    logger.error(`🚨 告警: ${title} - ${message}`);
    
    // TODO: 实现具体的告警机制
    // - 发送邮件
    // - 发送 Slack/钉钉通知
    // - 记录到监控系统
  }

  /**
   * 添加到历史记录
   */
  addToHistory(record) {
    this.runHistory.push(record);
    
    // 只保留最近100条记录
    if (this.runHistory.length > 100) {
      this.runHistory = this.runHistory.slice(-100);
    }
  }

  /**
   * 获取状态信息
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      lastRun: this.lastRun,
      nextRun: this.nextRun,
      jobActive: !!this.job,
      historyCount: this.runHistory.length,
      recentRuns: this.runHistory.slice(-10)
    };
  }

  /**
   * 获取统计信息
   */
  getStats() {
    const recent = this.runHistory.slice(-20);
    
    if (recent.length === 0) {
      return null;
    }

    const totalSuccess = recent.filter(r => r.success).length;
    const totalFetched = recent.reduce((sum, r) => sum + (r.stats?.fetched || 0), 0);
    const totalProcessed = recent.reduce((sum, r) => sum + (r.stats?.processed || 0), 0);
    const totalSuccessArticles = recent.reduce((sum, r) => sum + (r.stats?.success || 0), 0);
    const totalFailed = recent.reduce((sum, r) => sum + (r.stats?.failed || 0), 0);
    const totalDuplicate = recent.reduce((sum, r) => sum + (r.stats?.duplicate || 0), 0);
    const avgDuration = recent.reduce((sum, r) => sum + (r.duration || 0), 0) / recent.length;

    return {
      period: '最近20次运行',
      totalRuns: recent.length,
      successRate: ((totalSuccess / recent.length) * 100).toFixed(2) + '%',
      avgFetched: (totalFetched / recent.length).toFixed(1),
      avgProcessed: (totalProcessed / recent.length).toFixed(1),
      avgSuccess: (totalSuccessArticles / recent.length).toFixed(1),
      avgFailed: (totalFailed / recent.length).toFixed(1),
      avgDuplicate: (totalDuplicate / recent.length).toFixed(1),
      avgDuration: (avgDuration / 1000).toFixed(2) + 's',
      duplicateRate: totalProcessed > 0 
        ? ((totalDuplicate / totalProcessed) * 100).toFixed(2) + '%' 
        : 'N/A',
      failureRate: totalProcessed > 0 
        ? ((totalFailed / totalProcessed) * 100).toFixed(2) + '%' 
        : 'N/A'
    };
  }
}

// 单例模式
let instance = null;

function getSchedulerInstance() {
  if (!instance) {
    instance = new NewsSchedulerService();
  }
  return instance;
}

export { NewsSchedulerService, getSchedulerInstance };
