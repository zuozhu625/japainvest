#!/usr/bin/env node

/**
 * 独立的数字货币数据收集代理
 * 功能: 自动化数据抓取，不提供HTTP接口
 * 与数据服务API分离运行
 */

import EnhancedCryptoAgent from './EnhancedCryptoAgent.js';
import logger from './logger.js';
import dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

async function startCryptoDataAgent() {
  try {
    logger.info('🚀 启动独立数字货币数据收集代理...');
    
    const agent = new EnhancedCryptoAgent();
    
    // 启动代理
    await agent.start();
    
    logger.info('✅ 数字货币数据收集代理已启动');
    logger.info('📊 调度任务:');
    logger.info('   - 增强数据收集: 每20分钟');
    logger.info('   - 池重新评估: 每小时');
    logger.info('   - 数据归档: 每天');
    logger.info('   - 健康检查: 每5分钟');
    
    // 优雅关闭处理
    process.on('SIGTERM', async () => {
      logger.info('🛑 收到 SIGTERM 信号，开始优雅关闭数据收集代理...');
      await agent.stop();
      logger.info('✅ 数字货币数据收集代理已停止');
      process.exit(0);
    });
    
    process.on('SIGINT', async () => {
      logger.info('🛑 收到 SIGINT 信号，开始优雅关闭数据收集代理...');
      await agent.stop();
      logger.info('✅ 数字货币数据收集代理已停止');
      process.exit(0);
    });
    
    // 保持进程运行
    process.on('uncaughtException', (error) => {
      logger.error('未捕获的异常:', error);
      process.exit(1);
    });
    
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('未处理的Promise拒绝:', reason);
      process.exit(1);
    });
    
  } catch (error) {
    logger.error('数字货币数据收集代理启动失败:', error);
    process.exit(1);
  }
}

// 启动代理
startCryptoDataAgent();
