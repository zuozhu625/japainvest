#!/usr/bin/env node

/**
 * 智能体统一启动脚本
 * 管理所有智能体的启动、停止和监控
 */

import AgentManager from './agent-manager.js';
import { logger } from '../../src/utils/logger.js';

class AllAgentsStarter {
  constructor() {
    this.manager = new AgentManager();
    this.agents = [
      {
        name: 'crypto-news',
        script: 'crypto-news-agent.js',
        description: '数字货币新闻智能体',
        autoRestart: true
      },
      {
        name: 'stock-news',
        script: 'stock-news-agent.js',
        description: '股票新闻智能体',
        autoRestart: true
      },
      {
        name: 'daily-crypto-analysis',
        script: 'daily-crypto-analysis.agent.js',
        description: '数字货币每日分析智能体',
        autoRestart: true
      },
      {
        name: 'us-stock-daily-analysis',
        script: 'us-stock-daily-analysis.agent.js',
        description: '美股每日分析智能体',
        autoRestart: true
      },
      {
        name: 'jp-stock-daily-analysis',
        script: 'jp-stock-daily-analysis.agent.js',
        description: '日股每日分析智能体',
        autoRestart: true
      },
      {
        name: 'hk-stock-daily-analysis',
        script: 'hk-stock-daily-analysis.agent.js',
        description: '港股每日分析智能体',
        autoRestart: true
      },
      {
        name: 'crypto-individual-analysis',
        script: 'crypto-individual-analysis.agent.js',
        description: '数字货币个体分析智能体',
        autoRestart: true
      },
      {
        name: 'equity-individual-analysis',
        script: 'equity-individual-analysis.agent.js',
        description: '跨市场热门个股个体分析智能体',
        autoRestart: true
      }
    ];
  }

  /**
   * 启动所有智能体
   */
  async startAll() {
    try {
      logger.info('🚀 开始启动所有智能体...');
      
      // 设置优雅关闭处理
      this.manager.setupGracefulShutdown();
      
      // 启动状态监控
      this.manager.startMonitoring();
      
      // 逐个启动智能体
      for (const agent of this.agents) {
        try {
          logger.info(`启动 ${agent.description}...`);
          await this.manager.startAgent(agent.name, agent.script, {
            autoRestart: agent.autoRestart
          });
          
          // 等待一段时间再启动下一个，避免资源竞争
          await new Promise(resolve => setTimeout(resolve, 3000));
          
        } catch (error) {
          logger.error(`启动 ${agent.description} 失败:`, error);
          // 继续启动其他智能体
        }
      }
      
      logger.info('✅ 所有智能体启动完成');
      
      // 显示状态
      this.showStatus();
      
      // 设置定期状态报告
      setInterval(() => {
        this.showStatus();
      }, 5 * 60 * 1000); // 每5分钟显示一次状态
      
    } catch (error) {
      logger.error('❌ 启动智能体时发生错误:', error);
      process.exit(1);
    }
  }

  /**
   * 启动特定智能体
   */
  async startSpecific(agentNames) {
    try {
      logger.info(`🚀 启动指定智能体: ${agentNames.join(', ')}`);
      
      this.manager.setupGracefulShutdown();
      this.manager.startMonitoring();
      
      for (const agentName of agentNames) {
        const agent = this.agents.find(a => a.name === agentName);
        if (!agent) {
          logger.error(`未找到智能体: ${agentName}`);
          continue;
        }
        
        try {
          logger.info(`启动 ${agent.description}...`);
          await this.manager.startAgent(agent.name, agent.script, {
            autoRestart: agent.autoRestart
          });
          
          await new Promise(resolve => setTimeout(resolve, 2000));
          
        } catch (error) {
          logger.error(`启动 ${agent.description} 失败:`, error);
        }
      }
      
      logger.info('✅ 指定智能体启动完成');
      this.showStatus();
      
    } catch (error) {
      logger.error('❌ 启动指定智能体时发生错误:', error);
      process.exit(1);
    }
  }

  /**
   * 显示智能体状态
   */
  showStatus() {
    const status = this.manager.getStatus();
    
    logger.info('📊 智能体状态报告:');
    logger.info('=' .repeat(50));
    
    for (const agent of this.agents) {
      const agentStatus = status[agent.name];
      if (agentStatus) {
        const uptime = Math.floor(agentStatus.uptime / 1000 / 60); // 分钟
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
    
    logger.info('=' .repeat(50));
  }

  /**
   * 解析命令行参数
   */
  parseArgs() {
    const args = process.argv.slice(2);
    
    if (args.includes('--help') || args.includes('-h')) {
      this.showHelp();
      process.exit(0);
    }
    
    if (args.includes('--status')) {
      // 这里可以连接到运行中的管理器获取状态
      logger.info('状态查询功能待实现');
      process.exit(0);
    }
    
    // 检查是否指定了特定智能体
    const agentArgs = args.filter(arg => !arg.startsWith('--'));
    if (agentArgs.length > 0) {
      return { mode: 'specific', agents: agentArgs };
    }
    
    return { mode: 'all' };
  }

  /**
   * 显示帮助信息
   */
  showHelp() {
    console.log(`
智能体管理器使用说明:

用法:
  node start-all-agents.js [选项] [智能体名称...]

选项:
  --help, -h     显示此帮助信息
  --status       显示当前智能体状态

智能体名称:
  crypto-news              数字货币新闻智能体
  stock-news               股票新闻智能体
  daily-crypto-analysis    数字货币每日分析智能体
  us-stock-daily-analysis  美股每日分析智能体
  jp-stock-daily-analysis  日股每日分析智能体
  hk-stock-daily-analysis  港股每日分析智能体
  crypto-individual-analysis 数字货币个体分析智能体
  equity-individual-analysis 跨市场热门个股个体分析智能体

示例:
  node start-all-agents.js                           # 启动所有智能体
  node start-all-agents.js crypto-news stock-news    # 只启动指定智能体
  node start-all-agents.js --status                  # 查看状态
    `);
  }
}

// 主程序
async function main() {
  const starter = new AllAgentsStarter();
  const config = starter.parseArgs();
  
  if (config.mode === 'all') {
    await starter.startAll();
  } else if (config.mode === 'specific') {
    await starter.startSpecific(config.agents);
  }
}

main().catch(error => {
  logger.error('启动失败:', error);
  process.exit(1);
});