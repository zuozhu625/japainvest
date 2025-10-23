/**
 * 增强调度器
 * 管理热门200币池 + 新兴大波动币池 + K线 + 技术指标的完整数据流
 */

import cron from 'node-cron';
import logger from '../utils/logger.js';
import EnhancedCryptoCollector from './EnhancedCryptoCollector.js';
import KlineDataCollector from './KlineDataCollector.js';
import TechnicalIndicatorCalculator from './TechnicalIndicatorCalculator.js';
import { PrismaClient } from '@prisma/client';

class EnhancedScheduler {
  constructor() {
    this.prisma = new PrismaClient();
    this.enhancedCollector = new EnhancedCryptoCollector();
    this.klineCollector = new KlineDataCollector();
    this.indicatorCalculator = new TechnicalIndicatorCalculator();
    
    this.isRunning = false;
    this.jobs = new Map();
    this.stats = {
      lastRun: null,
      totalRuns: 0,
      successRuns: 0,
      failedRuns: 0,
      lastError: null
    };
    
    // 调度配置
    this.scheduleConfig = {
      // 每20分钟：增强数据收集
      enhancedCollection: '*/20 * * * *',
      
      // 每小时：K线数据收集 (1h间隔)
      hourlyKlines: '5 * * * *',
      
      // 每4小时：技术指标计算
      technicalIndicators: '10 */4 * * *',
      
      // 每天：日线K线 + 日度归档
      dailyTasks: '0 1 * * *',
      
      // 每周：池重平衡
      weeklyRebalance: '0 2 * * 1'
    };
  }

  /**
   * 启动调度器
   */
  start() {
    if (this.isRunning) {
      logger.warn('⚠️ 调度器已在运行中');
      return;
    }
    
    logger.info('🚀 启动增强调度器...');
    
    // 1. 每20分钟：增强数据收集
    this.jobs.set('enhancedCollection', cron.schedule(
      this.scheduleConfig.enhancedCollection,
      () => this.runEnhancedCollection(),
      { scheduled: false }
    ));
    
    // 2. 每小时：小时线K线数据
    this.jobs.set('hourlyKlines', cron.schedule(
      this.scheduleConfig.hourlyKlines,
      () => this.runHourlyKlines(),
      { scheduled: false }
    ));
    
    // 3. 每4小时：技术指标计算
    this.jobs.set('technicalIndicators', cron.schedule(
      this.scheduleConfig.technicalIndicators,
      () => this.runTechnicalIndicators(),
      { scheduled: false }
    ));
    
    // 4. 每天：日线数据 + 归档
    this.jobs.set('dailyTasks', cron.schedule(
      this.scheduleConfig.dailyTasks,
      () => this.runDailyTasks(),
      { scheduled: false }
    ));
    
    // 5. 每周：池重平衡
    this.jobs.set('weeklyRebalance', cron.schedule(
      this.scheduleConfig.weeklyRebalance,
      () => this.runWeeklyRebalance(),
      { scheduled: false }
    ));
    
    // 启动所有任务
    this.jobs.forEach((job, name) => {
      job.start();
      logger.info(`✅ 启动任务: ${name}`);
    });
    
    this.isRunning = true;
    logger.success('🎯 增强调度器启动完成');
    
    // 立即执行一次增强数据收集
    setTimeout(() => this.runEnhancedCollection(), 5000);
  }

  /**
   * 停止调度器
   */
  stop() {
    if (!this.isRunning) {
      logger.warn('⚠️ 调度器未在运行');
      return;
    }
    
    logger.info('🛑 停止增强调度器...');
    
    this.jobs.forEach((job, name) => {
      job.stop();
      logger.info(`⏹️ 停止任务: ${name}`);
    });
    
    this.jobs.clear();
    this.isRunning = false;
    
    logger.success('✅ 增强调度器已停止');
  }

  /**
   * 执行增强数据收集 (每20分钟)
   */
  async runEnhancedCollection() {
    const taskName = '增强数据收集';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      this.updateStats('start');
      
      // 执行增强数据收集
      const result = await this.enhancedCollector.executeEnhancedCollection();
      
      if (result.success) {
        this.updateStats('success');
        logger.success(`✅ ${taskName}完成: ${result.totalAssets} 资产, 热门池 ${result.hot200Count}, 新兴池 ${result.emergingCount}`);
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
   * 执行小时线K线收集 (每小时)
   */
  async runHourlyKlines() {
    const taskName = '小时线K线收集';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      // 获取活跃币池
      const activeSymbols = await this.getActivePoolSymbols();
      
      if (activeSymbols.length === 0) {
        logger.warn('⚠️ 没有活跃币种，跳过K线收集');
        return { success: false, error: '无活跃币种' };
      }
      
      // 收集1小时K线数据
      const result = await this.klineCollector.executeKlineCollection(
        activeSymbols, 
        ['1h']
      );
      
      if (result.success) {
        logger.success(`✅ ${taskName}完成: 收集 ${result.collected}, 保存 ${result.saved}`);
      } else {
        logger.error(`❌ ${taskName}失败: ${result.error}`);
      }
      
      return result;
      
    } catch (error) {
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 执行技术指标计算 (每4小时)
   */
  async runTechnicalIndicators() {
    const taskName = '技术指标计算';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      // 获取活跃币池
      const activeSymbols = await this.getActivePoolSymbols();
      
      if (activeSymbols.length === 0) {
        logger.warn('⚠️ 没有活跃币种，跳过技术指标计算');
        return { success: false, error: '无活跃币种' };
      }
      
      // 计算1小时和1天的技术指标
      const intervals = ['1h', '1d'];
      const results = [];
      
      for (const interval of intervals) {
        logger.info(`📊 计算 ${interval} 技术指标...`);
        
        const indicators = await this.indicatorCalculator.calculateIndicatorsForPool(
          activeSymbols, 
          interval
        );
        
        if (indicators.length > 0) {
          await this.indicatorCalculator.saveIndicators(indicators);
          results.push({ interval, count: indicators.length });
        }
      }
      
      const totalIndicators = results.reduce((sum, r) => sum + r.count, 0);
      
      logger.success(`✅ ${taskName}完成: ${totalIndicators} 个指标`);
      
      return {
        success: true,
        results,
        totalIndicators
      };
      
    } catch (error) {
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 执行日度任务 (每天)
   */
  async runDailyTasks() {
    const taskName = '日度任务';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      const results = {};
      
      // 1. 收集日线K线数据
      const activeSymbols = await this.getActivePoolSymbols();
      
      if (activeSymbols.length > 0) {
        logger.info('📊 收集日线K线数据...');
        const klineResult = await this.klineCollector.executeKlineCollection(
          activeSymbols, 
          ['1d']
        );
        results.klines = klineResult;
      }
      
      // 2. 计算日线技术指标
      if (activeSymbols.length > 0) {
        logger.info('📈 计算日线技术指标...');
        const indicators = await this.indicatorCalculator.calculateIndicatorsForPool(
          activeSymbols, 
          '1d'
        );
        
        if (indicators.length > 0) {
          await this.indicatorCalculator.saveIndicators(indicators);
          results.indicators = { count: indicators.length };
        }
      }
      
      // 3. 执行日度归档
      logger.info('📚 执行日度归档...');
      const archiveResult = await this.runDailyArchive();
      results.archive = archiveResult;
      
      // 4. 清理过期数据
      logger.info('🧹 清理过期数据...');
      await this.klineCollector.cleanupOldKlines();
      
      logger.success(`✅ ${taskName}完成`);
      
      return {
        success: true,
        results
      };
      
    } catch (error) {
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 执行周度重平衡 (每周)
   */
  async runWeeklyRebalance() {
    const taskName = '周度重平衡';
    logger.info(`🔄 开始执行: ${taskName}`);
    
    try {
      // 强制重新评估币池
      const result = await this.enhancedCollector.executeEnhancedCollection();
      
      if (result.success) {
        logger.success(`✅ ${taskName}完成: 热门池 ${result.hot200Count}, 新兴池 ${result.emergingCount}`);
      } else {
        logger.error(`❌ ${taskName}失败: ${result.error}`);
      }
      
      return result;
      
    } catch (error) {
      logger.error(`❌ ${taskName}异常:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 执行日度归档
   */
  async runDailyArchive() {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // 检查是否已归档
      const existingArchive = await this.prisma.factCryptoAssetDaily.findFirst({
        where: { date: today }
      });
      
      if (existingArchive) {
        logger.info('📚 今日已归档，跳过');
        return { success: true, message: '已归档' };
      }
      
      // 获取昨日数据进行归档
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
      const dayStart = new Date(yesterday);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(yesterday);
      dayEnd.setHours(23, 59, 59, 999);
      
      // 聚合昨日数据
      const dailyData = await this.prisma.factCryptoAssetIntradayExtended.groupBy({
        by: ['symbol'],
        where: {
          asOf: {
            gte: dayStart,
            lte: dayEnd
          }
        },
        _avg: {
          priceUsd: true,
          volume24hUsd: true
        },
        _max: {
          priceUsd: true
        },
        _min: {
          priceUsd: true
        }
      });
      
      if (dailyData.length > 0) {
        const archiveRecords = dailyData.map(data => ({
          date: yesterday,
          symbol: data.symbol,
          closeUsd: data._avg.priceUsd,
          volumeUsd: data._avg.volume24hUsd,
          highUsd: data._max.priceUsd,
          lowUsd: data._min.priceUsd,
          source: 'enhanced_collector'
        }));
        
        await this.prisma.factCryptoAssetDaily.createMany({
          data: archiveRecords,
          skipDuplicates: true
        });
        
        logger.success(`📚 日度归档完成: ${archiveRecords.length} 条记录`);
        return { success: true, count: archiveRecords.length };
      }
      
      return { success: true, count: 0 };
      
    } catch (error) {
      logger.error('❌ 日度归档失败:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 获取活跃币池符号
   */
  async getActivePoolSymbols() {
    try {
      const activePools = await this.prisma.cryptoWatchPool.findMany({
        where: { isActive: true },
        select: { symbol: true }
      });
      
      return [...new Set(activePools.map(p => p.symbol))];
      
    } catch (error) {
      logger.error('❌ 获取活跃币池失败:', error.message);
      return [];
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
   * 获取调度器状态
   */
  getStatus() {
    const successRate = this.stats.totalRuns > 0 ? 
      (this.stats.successRuns / this.stats.totalRuns * 100).toFixed(2) : 0;
    
    return {
      isRunning: this.isRunning,
      activeJobs: Array.from(this.jobs.keys()),
      stats: {
        ...this.stats,
        successRate: `${successRate}%`
      },
      scheduleConfig: this.scheduleConfig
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
      case 'hourlyKlines':
        return await this.runHourlyKlines();
      case 'technicalIndicators':
        return await this.runTechnicalIndicators();
      case 'dailyTasks':
        return await this.runDailyTasks();
      case 'weeklyRebalance':
        return await this.runWeeklyRebalance();
      default:
        throw new Error(`未知任务: ${taskName}`);
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    this.stop();
    
    await this.enhancedCollector.cleanup();
    await this.klineCollector.cleanup();
    await this.indicatorCalculator.cleanup();
    await this.prisma.$disconnect();
    
    logger.info('🧹 EnhancedScheduler 资源清理完成');
  }
}

export default EnhancedScheduler;




