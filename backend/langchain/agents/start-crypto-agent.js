#!/usr/bin/env node

/**
 * 数字货币智能体启动脚本
 * 启动数字货币新闻和每日分析智能体
 */

import AgentManager from './agent-manager.js';
import { logger } from '../../src/utils/logger.js';

class CryptoAgentStarter {
  constructor() {
    this.manager = new AgentManager();
  }

  /**
   * 启动数字货币相关智能体
   */
  async start() {
    try {
      logger.info('🚀 启动数字货币智能体...');
      
      // 设置优雅关闭处理
      this.manager.setupGracefulShutdown();
      
      // 启动状态监控
      this.manager.startMonitoring();
      
      // 启动数字货币新闻智能体
      logger.info('启动数字货币新闻智能体...');
      await this.manager.startAgent('crypto-news', 'crypto-news-agent.js', {
        autoRestart: true
      });
      
      // 等待一段时间
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // 启动数字货币每日分析智能体
      logger.info('启动数字货币每日分析智能体...');
      await this.manager.startAgent('daily-crypto-analysis', 'daily-crypto-analysis.agent.js', {
        autoRestart: true
      });
      
      logger.info('✅ 数字货币智能体启动完成');
      
      // 显示状态
      this.showStatus();
      
    } catch (error) {
      logger.error('❌ 启动数字货币智能体失败:', error);
      process.exit(1);
    }
  }

  /**
   * 显示智能体状态
   */
  showStatus() {
    const status = this.manager.getStatus();
    
    logger.info('📊 数字货币智能体状态:');
    logger.info('=' .repeat(40));
    
    const agents = [
      { name: 'crypto-news', description: '数字货币新闻智能体' },
      { name: 'daily-crypto-analysis', description: '数字货币每日分析智能体' }
    ];
    
    for (const agent of agents) {
      const agentStatus = status[agent.name];
      if (agentStatus) {
        const uptime = Math.floor(agentStatus.uptime / 1000 / 60);
        logger.info(`${agent.description}:`);
        logger.info(`  状态: ${agentStatus.running ? '✅ 运行中' : '❌ 已停止'}`);
        logger.info(`  PID: ${agentStatus.pid}`);
        logger.info(`  运行时间: ${uptime} 分钟`);
        logger.info(`  重启次数: ${agentStatus.restartAttempts}`);
      } else {
        logger.info(`${agent.description}: ❌ 未启动`);
      }
      logger.info('');
    }
    
    logger.info('=' .repeat(40));
  }
}

// 启动数字货币智能体
const starter = new CryptoAgentStarter();
starter.start().catch(error => {
  logger.error('数字货币智能体启动失败:', error);
  process.exit(1);
});