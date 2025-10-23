/**
 * 数字货币数据调度器
 * 管理20分钟滚动快照、日度归档、监控告警等任务
 */

import cron from 'node-cron';
import { PrismaClient } from '@prisma/client';
import CryptoDataService from './CryptoDataService.js';
import logger from '../utils/logger.js';

class CryptoScheduler {
  constructor() {
    this.prisma = new PrismaClient();
    this.cryptoDataService = new CryptoDataService();
    this.isRunning = false;
    this.tasks = new Map();
    
    // 任务配置
    this.taskConfig = {
      dataCollection: {
        cron: '*/20 * * * *', // 每20分钟
        enabled: true,
        maxRetries: 3,
        retryDelay: 60000 // 1分钟
      },
      dailyArchive: {
        cron: '5 0 * * *', // 每日UTC 00:05
        enabled: true,
        maxRetries: 2,
        retryDelay: 300000 // 5分钟
      },
      healthCheck: {
        cron: '*/5 * * * *', // 每5分钟
        enabled: true,
        maxRetries: 1,
        retryDelay: 30000 // 30秒
      },
      cleanup: {
        cron: '0 2 * * 0', // 每周日凌晨2点
        enabled: true,
        maxRetries: 1,
        retryDelay: 0
      }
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
      // 初始化检查
      await this.initializeCheck();
      
      // 注册定时任务
      this.registerTasks();
      
      // 执行一次初始数据收集
      await this.executeInitialCollection();
      
      this.isRunning = true;
      logger.info('✅ 数字货币数据调度器启动成功');
      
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
    
    // 停止所有定时任务
    for (const [taskName, task] of this.tasks) {
      if (task && task.destroy) {
        task.destroy();
        logger.info(`📋 停止任务: ${taskName}`);
      }
    }
    
    this.tasks.clear();
    
    // 清理资源
    await this.cryptoDataService.cleanup();
    await this.prisma.$disconnect();
    
    this.isRunning = false;
    logger.info('✅ 数字货币数据调度器已停止');
  }

  /**
   * 初始化检查
   */
  async initializeCheck() {
    logger.info('🔍 执行初始化检查...');
    
    // 检查数据库连接
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      logger.info('✅ 数据库连接正常');
    } catch (error) {
      throw new Error(`数据库连接失败: ${error.message}`);
    }
    
    // 检查必要的维度表数据
    const assetCount = await this.prisma.dim_crypto_asset.count({ where: { is_active: true } });
    const sectorCount = await this.prisma.dim_crypto_sector.count({ where: { is_active: true } });
    const mappingCount = await this.prisma.map_asset_sector.count();
    
    if (assetCount === 0) {
      throw new Error('缺少活跃的数字货币资产数据');
    }
    
    if (sectorCount === 0) {
      throw new Error('缺少板块分类数据');
    }
    
    if (mappingCount === 0) {
      throw new Error('缺少资产-板块映射数据');
    }
    
    logger.info(`📊 数据检查通过: ${assetCount} 资产, ${sectorCount} 板块, ${mappingCount} 映射`);
  }

  /**
   * 注册定时任务
   */
  registerTasks() {
    // 1. 数据收集任务 (每20分钟)
    if (this.taskConfig.dataCollection.enabled) {
      const dataCollectionTask = cron.schedule(
        this.taskConfig.dataCollection.cron,
        () => this.executeWithRetry('dataCollection', () => this.executeDataCollection()),
        { scheduled: false }
      );
      
      this.tasks.set('dataCollection', dataCollectionTask);
      dataCollectionTask.start();
      logger.info('📋 注册任务: 数据收集 (每20分钟)');
    }

    // 2. 日度归档任务 (每日UTC 00:05)
    if (this.taskConfig.dailyArchive.enabled) {
      const dailyArchiveTask = cron.schedule(
        this.taskConfig.dailyArchive.cron,
        () => this.executeWithRetry('dailyArchive', () => this.executeDailyArchive()),
        { scheduled: false, timezone: 'UTC' }
      );
      
      this.tasks.set('dailyArchive', dailyArchiveTask);
      dailyArchiveTask.start();
      logger.info('📋 注册任务: 日度归档 (每日UTC 00:05)');
    }

    // 3. 健康检查任务 (每5分钟)
    if (this.taskConfig.healthCheck.enabled) {
      const healthCheckTask = cron.schedule(
        this.taskConfig.healthCheck.cron,
        () => this.executeWithRetry('healthCheck', () => this.executeHealthCheck()),
        { scheduled: false }
      );
      
      this.tasks.set('healthCheck', healthCheckTask);
      healthCheckTask.start();
      logger.info('📋 注册任务: 健康检查 (每5分钟)');
    }

    // 4. 数据清理任务 (每周日凌晨2点)
    if (this.taskConfig.cleanup.enabled) {
      const cleanupTask = cron.schedule(
        this.taskConfig.cleanup.cron,
        () => this.executeWithRetry('cleanup', () => this.executeCleanup()),
        { scheduled: false }
      );
      
      this.tasks.set('cleanup', cleanupTask);
      cleanupTask.start();
      logger.info('📋 注册任务: 数据清理 (每周日凌晨2点)');
    }
  }

  /**
   * 执行初始数据收集
   */
  async executeInitialCollection() {
    logger.info('🎯 执行初始数据收集...');
    
    try {
      await this.cryptoDataService.executeDataCollection();
      logger.info('✅ 初始数据收集完成');
    } catch (error) {
      logger.error('❌ 初始数据收集失败:', error);
      // 不抛出错误，允许调度器继续运行
    }
  }

  /**
   * 执行数据收集任务
   */
  async executeDataCollection() {
    const taskId = `data_collection_${Date.now()}`;
    logger.info(`📊 开始数据收集任务 [${taskId}]`);
    
    try {
      const result = await this.cryptoDataService.executeDataCollection();
      
      // 记录任务执行结果
      await this.logTaskExecution('data_collection', true, result.duration, null);
      
      logger.info(`✅ 数据收集任务完成 [${taskId}] - 耗时: ${result.duration}ms`);
      
    } catch (error) {
      await this.logTaskExecution('data_collection', false, null, error.message);
      throw error;
    }
  }

  /**
   * 执行日度归档任务
   */
  async executeDailyArchive() {
    const taskId = `daily_archive_${Date.now()}`;
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - 1); // 归档前一天的数据
    
    logger.info(`📚 开始日度归档任务 [${taskId}] - 目标日期: ${targetDate.toISOString().split('T')[0]}`);
    
    try {
      const startTime = Date.now();
      
      // 1. 资产层日度归档
      await this.archiveAssetDaily(targetDate);
      
      // 2. 板块层日度归档
      await this.archiveSectorDaily(targetDate);
      
      // 3. 市场层日度归档
      await this.archiveMarketDaily(targetDate);
      
      // 4. 生成AI数据包
      await this.generateAIDataPackage(targetDate);
      
      const duration = Date.now() - startTime;
      await this.logTaskExecution('daily_archive', true, duration, null);
      
      logger.info(`✅ 日度归档任务完成 [${taskId}] - 耗时: ${duration}ms`);
      
    } catch (error) {
      await this.logTaskExecution('daily_archive', false, null, error.message);
      throw error;
    }
  }

  /**
   * 资产层日度归档
   */
  async archiveAssetDaily(targetDate) {
    const dateStr = targetDate.toISOString().split('T')[0];
    
    // 获取目标日期的最后一条记录作为收盘价
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    
    const latestAssetData = await this.prisma.fact_crypto_asset_intraday.findMany({
      where: {
        as_of: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      orderBy: {
        as_of: 'desc'
      },
      distinct: ['symbol']
    });
    
    if (latestAssetData.length === 0) {
      logger.warn(`⚠️ 目标日期无资产数据: ${dateStr}`);
      return;
    }
    
    const dailyAssetData = latestAssetData.map(asset => ({
      date: targetDate,
      symbol: asset.symbol,
      close_usd: asset.price_usd,
      ret_1d_pct: asset.chg_24h_pct,
      volume_usd: asset.volume_24h_usd,
      oi_usd: null, // 待实现
      funding_avg: null, // 待实现
      source: asset.source_id
    }));
    
    await this.prisma.fact_crypto_asset_daily.createMany({
      data: dailyAssetData,
      skipDuplicates: true
    });
    
    logger.info(`📊 资产日度归档: ${dailyAssetData.length} 条记录`);
  }

  /**
   * 板块层日度归档
   */
  async archiveSectorDaily(targetDate) {
    const dateStr = targetDate.toISOString().split('T')[0];
    
    // 获取目标日期的板块数据
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    
    const sectorData = await this.prisma.fact_crypto_sector_intraday.findMany({
      where: {
        as_of: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      orderBy: {
        as_of: 'desc'
      },
      distinct: ['sector_id']
    });
    
    if (sectorData.length === 0) {
      logger.warn(`⚠️ 目标日期无板块数据: ${dateStr}`);
      return;
    }
    
    // 生成每个板块的涨跌幅排行
    const dailySectorData = [];
    
    for (const sector of sectorData) {
      // 获取该板块的资产表现
      const sectorAssets = await this.getSectorAssetPerformance(sector.sector_id, targetDate);
      
      const topGainers = sectorAssets
        .sort((a, b) => (b.chg_24h_pct || 0) - (a.chg_24h_pct || 0))
        .slice(0, 5)
        .map(asset => ({
          symbol: asset.symbol,
          return: asset.chg_24h_pct
        }));
      
      const topLosers = sectorAssets
        .sort((a, b) => (a.chg_24h_pct || 0) - (b.chg_24h_pct || 0))
        .slice(0, 5)
        .map(asset => ({
          symbol: asset.symbol,
          return: asset.chg_24h_pct
        }));
      
      dailySectorData.push({
        date: targetDate,
        sector_id: sector.sector_id,
        ret_1d_capw: sector.return_24h_capw,
        ret_1d_eqw: sector.return_24h_eqw,
        turnover_usd: sector.turnover_24h_usd,
        flow_proxy_pct: sector.flow_proxy_pct,
        top_gainers: JSON.stringify(topGainers),
        top_losers: JSON.stringify(topLosers),
        sample_size: sector.sample_size
      });
    }
    
    await this.prisma.fact_crypto_sector_daily.createMany({
      data: dailySectorData,
      skipDuplicates: true
    });
    
    logger.info(`📈 板块日度归档: ${dailySectorData.length} 条记录`);
  }

  /**
   * 市场层日度归档
   */
  async archiveMarketDaily(targetDate) {
    const dateStr = targetDate.toISOString().split('T')[0];
    
    // 获取目标日期的市场数据
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    
    const assetData = await this.prisma.fact_crypto_asset_intraday.findMany({
      where: {
        as_of: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      orderBy: {
        as_of: 'desc'
      },
      distinct: ['symbol']
    });
    
    if (assetData.length === 0) {
      logger.warn(`⚠️ 目标日期无市场数据: ${dateStr}`);
      return;
    }
    
    // 计算市场指标
    const totalMcap = assetData.reduce((sum, asset) => sum + (asset.mcap_usd || 0), 0);
    const totalVolume = assetData.reduce((sum, asset) => sum + (asset.volume_24h_usd || 0), 0);
    
    const btcData = assetData.find(asset => asset.symbol === 'BTC');
    const ethData = assetData.find(asset => asset.symbol === 'ETH');
    
    // 计算上涨资产占比
    const advancingAssets = assetData.filter(asset => (asset.chg_24h_pct || 0) > 0).length;
    const breadthAdvPct = (advancingAssets / assetData.length) * 100;
    
    const marketDaily = {
      date: targetDate,
      btc_dominance: btcData?.dominance_pct || 0,
      eth_dominance: ethData?.dominance_pct || 0,
      stablecoin_supply_total_usd: 0, // 待实现
      ex_netflow_total_usd: 0, // 待实现
      total_mcap_usd: totalMcap,
      total_volume_usd: totalVolume,
      breadth_adv_pct: Math.round(breadthAdvPct * 100) / 100
    };
    
    await this.prisma.fact_crypto_market_daily.create({
      data: marketDaily
    });
    
    logger.info(`🌍 市场日度归档: 总市值 $${(totalMcap / 1e9).toFixed(1)}B, 上涨占比 ${breadthAdvPct.toFixed(1)}%`);
  }

  /**
   * 生成AI数据包
   */
  async generateAIDataPackage(targetDate) {
    const dateStr = targetDate.toISOString().split('T')[0];
    
    try {
      // 获取市场概况
      const marketData = await this.prisma.fact_crypto_market_daily.findUnique({
        where: { date: targetDate }
      });
      
      // 获取板块表现
      const sectorData = await this.prisma.fact_crypto_sector_daily.findMany({
        where: { date: targetDate },
        include: {
          dim_crypto_sector: true
        },
        orderBy: { ret_1d_capw: 'desc' }
      });
      
      // 构建AI数据包
      const aiDataPackage = {
        date: dateStr,
        market_overview: {
          total_mcap_usd: marketData?.total_mcap_usd || 0,
          total_volume_usd: marketData?.total_volume_usd || 0,
          btc_dominance: marketData?.btc_dominance || 0,
          eth_dominance: marketData?.eth_dominance || 0,
          breadth_adv_pct: marketData?.breadth_adv_pct || 0
        },
        sector_performance: {
          top_performers: sectorData.slice(0, 5).map(sector => ({
            sector_name: sector.dim_crypto_sector.sector_name,
            return_capw: sector.ret_1d_capw,
            return_eqw: sector.ret_1d_eqw,
            turnover_usd: sector.turnover_usd,
            top_gainers: JSON.parse(sector.top_gainers || '[]')
          })),
          worst_performers: sectorData.slice(-5).map(sector => ({
            sector_name: sector.dim_crypto_sector.sector_name,
            return_capw: sector.ret_1d_capw,
            return_eqw: sector.ret_1d_eqw,
            turnover_usd: sector.turnover_usd,
            top_losers: JSON.parse(sector.top_losers || '[]')
          }))
        },
        key_metrics: {
          sectors_advancing: sectorData.filter(s => (s.ret_1d_capw || 0) > 0).length,
          sectors_declining: sectorData.filter(s => (s.ret_1d_capw || 0) < 0).length,
          highest_volume_sector: sectorData.sort((a, b) => (b.turnover_usd || 0) - (a.turnover_usd || 0))[0]?.dim_crypto_sector?.sector_name
        },
        generated_at: new Date().toISOString()
      };
      
      // 保存AI数据包到文件或数据库
      // 这里可以根据需要选择存储方式
      logger.info(`🤖 AI数据包生成完成: ${dateStr}`);
      
      return aiDataPackage;
      
    } catch (error) {
      logger.error(`❌ AI数据包生成失败 [${dateStr}]:`, error);
      throw error;
    }
  }

  /**
   * 获取板块资产表现
   */
  async getSectorAssetPerformance(sectorId, targetDate) {
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    
    // 获取板块映射
    const mappings = await this.prisma.map_asset_sector.findMany({
      where: { sector_id: sectorId }
    });
    
    const symbols = mappings.map(m => m.symbol);
    
    // 获取资产数据
    const assetData = await this.prisma.fact_crypto_asset_intraday.findMany({
      where: {
        symbol: { in: symbols },
        as_of: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      orderBy: {
        as_of: 'desc'
      },
      distinct: ['symbol']
    });
    
    return assetData;
  }

  /**
   * 执行健康检查
   */
  async executeHealthCheck() {
    try {
      // 检查最近更新时间
      const latestUpdate = await this.prisma.fact_crypto_asset_intraday.findFirst({
        orderBy: { as_of: 'desc' }
      });
      
      if (!latestUpdate) {
        throw new Error('未找到任何数据');
      }
      
      const timeDiff = Date.now() - latestUpdate.as_of.getTime();
      const maxAge = 30 * 60 * 1000; // 30分钟
      
      if (timeDiff > maxAge) {
        throw new Error(`数据更新滞后: ${Math.round(timeDiff / 60000)} 分钟`);
      }
      
      // 检查数据完整性
      const assetCount = await this.prisma.fact_crypto_asset_intraday.count({
        where: { as_of: latestUpdate.as_of }
      });
      
      if (assetCount < 50) { // 期望至少50个资产
        throw new Error(`数据不完整: 仅 ${assetCount} 个资产`);
      }
      
      logger.info(`💚 健康检查通过: ${assetCount} 个资产, 最后更新 ${Math.round(timeDiff / 60000)} 分钟前`);
      
    } catch (error) {
      logger.error('❤️‍🩹 健康检查失败:', error.message);
      
      // 发送告警 (可以集成邮件、Slack等)
      await this.sendAlert('health_check_failed', error.message);
      
      throw error;
    }
  }

  /**
   * 执行数据清理
   */
  async executeCleanup() {
    const startTime = Date.now();
    logger.info('🧹 开始数据清理任务...');
    
    try {
      // 清理30天前的盘中数据
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      
      const deletedAssetRecords = await this.prisma.fact_crypto_asset_intraday.deleteMany({
        where: {
          as_of: { lt: thirtyDaysAgo }
        }
      });
      
      const deletedSectorRecords = await this.prisma.fact_crypto_sector_intraday.deleteMany({
        where: {
          as_of: { lt: thirtyDaysAgo }
        }
      });
      
      // 清理90天前的API日志
      const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      
      const deletedApiLogs = await this.prisma.raw_api_response.deleteMany({
        where: {
          as_of: { lt: ninetyDaysAgo }
        }
      });
      
      const duration = Date.now() - startTime;
      
      logger.info(`🧹 数据清理完成 - 耗时: ${duration}ms`);
      logger.info(`📊 清理统计: 资产记录 ${deletedAssetRecords.count}, 板块记录 ${deletedSectorRecords.count}, API日志 ${deletedApiLogs.count}`);
      
    } catch (error) {
      logger.error('❌ 数据清理失败:', error);
      throw error;
    }
  }

  /**
   * 带重试的任务执行
   */
  async executeWithRetry(taskName, taskFunction) {
    const config = this.taskConfig[taskName];
    let lastError = null;
    
    for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
      try {
        await taskFunction();
        return; // 成功执行，退出重试循环
        
      } catch (error) {
        lastError = error;
        logger.error(`❌ 任务执行失败 [${taskName}] - 尝试 ${attempt}/${config.maxRetries}:`, error.message);
        
        if (attempt < config.maxRetries && config.retryDelay > 0) {
          logger.info(`⏳ ${config.retryDelay / 1000} 秒后重试...`);
          await new Promise(resolve => setTimeout(resolve, config.retryDelay));
        }
      }
    }
    
    // 所有重试都失败了
    logger.error(`💥 任务彻底失败 [${taskName}] - 已尝试 ${config.maxRetries} 次`);
    await this.sendAlert(`task_failed_${taskName}`, lastError.message);
  }

  /**
   * 记录任务执行结果
   */
  async logTaskExecution(taskName, success, duration, errorMessage) {
    try {
      // 这里可以记录到专门的任务日志表
      logger.info(`📋 任务记录: ${taskName} - ${success ? '成功' : '失败'} - ${duration ? duration + 'ms' : 'N/A'}`);
      
    } catch (error) {
      logger.warn('⚠️ 任务日志记录失败:', error.message);
    }
  }

  /**
   * 发送告警
   */
  async sendAlert(alertType, message) {
    // 这里可以集成各种告警渠道
    logger.error(`🚨 告警 [${alertType}]: ${message}`);
    
    // 示例: 可以集成邮件、Slack、钉钉等
    // await this.emailService.sendAlert(alertType, message);
    // await this.slackService.sendAlert(alertType, message);
  }

  /**
   * 获取调度器状态
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      tasks: Array.from(this.tasks.keys()),
      taskConfig: this.taskConfig
    };
  }
}

export default CryptoScheduler;

