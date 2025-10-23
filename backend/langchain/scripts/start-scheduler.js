#!/usr/bin/env node
/**
 * 新闻调度器启动脚本
 * 独立运行模式
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { getSchedulerInstance } = require('../services/news-scheduler.service');
const { logger } = require('../../utils/logger');

async function main() {
  try {
    logger.info('==========================================');
    logger.info('🚀 数字货币新闻调度器启动中...');
    logger.info('==========================================');
    
    // 获取调度器实例
    const scheduler = getSchedulerInstance();
    
    // 启动调度器
    scheduler.start();
    
    logger.info('');
    logger.info('✅ 调度器已成功启动');
    logger.info('⏰ 执行频率: 每20分钟');
    logger.info('📊 监控接口: http://localhost:8090/api/v1/news-agent/status');
    logger.info('');
    logger.info('按 Ctrl+C 停止调度器');
    logger.info('==========================================');
    
    // 处理退出信号
    process.on('SIGINT', () => {
      logger.info('');
      logger.info('🛑 收到停止信号，正在关闭调度器...');
      scheduler.stop();
      logger.info('✅ 调度器已停止');
      process.exit(0);
    });
    
    process.on('SIGTERM', () => {
      logger.info('');
      logger.info('🛑 收到终止信号，正在关闭调度器...');
      scheduler.stop();
      logger.info('✅ 调度器已停止');
      process.exit(0);
    });
    
  } catch (error) {
    logger.error('❌ 调度器启动失败:', error);
    process.exit(1);
  }
}

// 运行
main();

