/**
 * 多市场数据收集器启动器
 * 功能: 启动后台定时数据收集服务
 * 用途: 独立进程运行，负责定时抓取和存储多市场股票数据
 */

import dotenv from 'dotenv';
import DataCollectionScheduler from './services/DataCollectionScheduler.js';
import logger from './logger.js';

// 加载环境变量
dotenv.config();

let dataScheduler = null;

async function main() {
  logger.info('🚀 启动多市场数据收集器...');
  
  try {
    // 创建数据收集调度器实例
    dataScheduler = new DataCollectionScheduler();
    
    // 启动调度器
    dataScheduler.start();
    
    // 设置优雅关闭处理
    const gracefulShutdown = async (signal) => {
      logger.info(`🛑 收到 ${signal} 信号，开始优雅关闭数据收集器...`);
      
      if (dataScheduler) {
        try {
          await dataScheduler.cleanup();
          logger.info('✅ 数据收集调度器已停止');
        } catch (error) {
          logger.error('❌ 停止数据收集调度器时出错:', error);
        }
      }
      
      logger.info('✅ 多市场数据收集器优雅关闭完成');
      process.exit(0);
    };
    
    // 监听进程信号
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGUSR2', () => gracefulShutdown('SIGUSR2')); // PM2 reload
    
    // 未捕获异常处理
    process.on('uncaughtException', (error) => {
      logger.error('❌ 未捕获异常:', error);
      gracefulShutdown('UNCAUGHT_EXCEPTION');
    });
    
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('❌ 未处理的Promise拒绝:', reason);
      logger.error('Promise:', promise);
      gracefulShutdown('UNHANDLED_REJECTION');
    });
    
    // 每5分钟输出一次统计信息
    setInterval(() => {
      const stats = dataScheduler.getStatistics();
      logger.info('📊 数据收集统计:');
      logger.info(`  - 总运行次数: ${stats.totalRuns}`);
      logger.info(`  - 成功次数: ${stats.successfulRuns}`);
      logger.info(`  - 失败次数: ${stats.failedRuns}`);
      logger.info(`  - 处理股票总数: ${stats.stocksProcessed}`);
      logger.info(`  - 下次执行: ${stats.nextRunTime}`);
      logger.info(`  - 运行状态: ${stats.isCollecting ? '收集中' : '等待中'}`);
    }, 5 * 60 * 1000);
    
    logger.info('✅ 多市场数据收集器已启动');
    logger.info('📊 支持市场: 美股(US)、日股(JP)、港股(HK)、A股(CN)');
    logger.info('⏰ 收集频率: 每20分钟一次');
    logger.info('🔄 数据收集服务正在运行...');
    
  } catch (error) {
    logger.error('❌ 多市场数据收集器启动失败:', error);
    process.exit(1);
  }
}

// 启动应用
main().catch(error => {
  logger.error('❌ 应用启动失败:', error);
  process.exit(1);
});