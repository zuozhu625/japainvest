#!/usr/bin/env node

/**
 * 股票智能体启动脚本
 * 启动股票新闻和美股每日分析智能体
 */

import AgentManager from './agent-manager.js';
import { logger } from '../../src/utils/logger.js';

class StockAgentStarter {
  constructor() {
    this.manager = new AgentManager();
  }

  /**
   * 启动股票相关智能体
   */
  async start() {
    try {
      logger.info('🚀 启动股票智能体...');
      
      // 设置优雅关闭处理
      this.manager.setupGracefulShutdown();
      
      // 启动状态监控
      this.manager.startMonitoring();
      
      // 启动股票新闻智能体
      logger.info('启动股票新闻智能体...');
      await this.manager.startAgent('stock-news', 'stock-news-agent.js', {
        autoRestart: true
      });
      
      // 等待一段时间
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // 启动美股每日分析智能体
      logger.info('启动美股每日分析智能体...');
      await this.manager.startAgent('us-stock-daily-analysis', 'us-stock-daily-analysis.agent.js', {
        autoRestart: true
      });
      
      logger.info('✅ 股票智能体启动完成');
      
      // 显示状态
      this.showStatus();
      
    } catch (error) {
      logger.error('❌ 启动股票智能体失败:', error);
      process.exit(1);
    }
  }

  /**
   * 显示智能体状态
   */
  showStatus() {
    const status = this.manager.getStatus();
    
    logger.info('📊 股票智能体状态:');
    logger.info('=' .repeat(40));
    
    const agents = [
      { name: 'stock-news', description: '股票新闻智能体' },
      { name: 'us-stock-daily-analysis', description: '美股每日分析智能体' }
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

// 启动股票智能体
const starter = new StockAgentStarter();
starter.start().catch(error => {
  logger.error('股票智能体启动失败:', error);
  process.exit(1);
});