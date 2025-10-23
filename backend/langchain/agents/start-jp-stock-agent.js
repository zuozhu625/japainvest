#!/usr/bin/env node

/**
 * 日本股市每日分析智能体启动脚本
 * 
 * 功能：
 * - 启动日本股市每日分析智能体
 * - 支持定时分析和手动触发
 * - 提供健康检查和状态监控
 * - 优雅的错误处理和资源清理
 */

import { JPStockDailyAnalysisAgent } from './jp-stock-daily-analysis.agent.js';
import moment from 'moment-timezone';
import fs from 'fs';
import path from 'path';

class JPStockAgentManager {
  constructor() {
    this.agent = null;
    this.isRunning = false;
    this.scheduledAnalysis = null;
    
    // 配置参数
    this.config = {
      // 核心股票 - 日本主要股票代码
      coreSymbols: ["7203", "8035", "9984", "6758", "9432", "6861", "4063"],
      
      // 分析参数
      focusSectors: 10,
      topNGainers: 10,
      topNLosers: 10,
      minMcapJpy: 100000000000, // 1000亿日元
      minTurnoverJpy: 1000000000, // 10亿日元
      
      // 定时分析配置
      enableScheduledAnalysis: process.env.JP_ENABLE_SCHEDULED_ANALYSIS === 'true',
      analysisTime: process.env.JP_ANALYSIS_TIME || '09:30', // JST 09:30
      timezone: 'Asia/Tokyo'
    };

    // 日志配置
    this.logDir = path.join(process.cwd(), 'langchain', 'logs');
    this.ensureLogDirectory();
  }

  /**
   * 确保日志目录存在
   */
  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  /**
   * 记录日志
   */
  log(level, message, data = null) {
    const timestamp = moment().tz(this.config.timezone).format('YYYY-MM-DD HH:mm:ss');
    const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    
    console.log(logMessage);
    
    if (data) {
      console.log(JSON.stringify(data, null, 2));
    }

    // 写入日志文件
    const logFile = path.join(this.logDir, 'jp-stock-agent.log');
    const logEntry = data ? `${logMessage}\n${JSON.stringify(data, null, 2)}\n` : `${logMessage}\n`;
    
    fs.appendFileSync(logFile, logEntry);
  }

  /**
   * 初始化智能体
   */
  async initialize() {
    try {
      this.log('info', '🚀 正在初始化日本股市智能体...');
      
      this.agent = new JPStockDailyAnalysisAgent(this.config);
      await this.agent.initialize();
      
      this.isRunning = true;
      this.log('info', '✅ 日本股市智能体初始化完成');
      
      return true;
    } catch (error) {
      this.log('error', '❌ 日本股市智能体初始化失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 执行单次分析
   */
  async runAnalysis(asOfDate = null) {
    try {
      if (!this.agent) {
        throw new Error('智能体未初始化');
      }

      const analysisDate = asOfDate || moment().tz(this.config.timezone).format('YYYY-MM-DD');
      this.log('info', `📈 开始执行日本股市分析`, { date: analysisDate });

      const result = await this.agent.performDailyAnalysis(analysisDate);
      
      this.log('info', '✅ 日本股市分析完成', {
        date: analysisDate,
        title: result.title,
        summary: result.summary?.substring(0, 100) + '...'
      });

      // 保存分析结果
      await this.saveAnalysisResult(result);
      
      return result;
    } catch (error) {
      this.log('error', '❌ 日本股市分析失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 保存分析结果
   */
  async saveAnalysisResult(result) {
    try {
      const outputDir = path.join(process.cwd(), 'output', 'jp-stock');
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      const filename = `jp-stock-analysis-${result.metadata.analysisDate}.json`;
      const filepath = path.join(outputDir, filename);
      
      fs.writeFileSync(filepath, JSON.stringify(result, null, 2));
      this.log('info', `💾 分析结果已保存`, { filepath });
    } catch (error) {
      this.log('error', '❌ 保存分析结果失败', { error: error.message });
    }
  }

  /**
   * 设置定时分析
   */
  setupScheduledAnalysis() {
    if (!this.config.enableScheduledAnalysis) {
      this.log('info', '⏰ 定时分析已禁用');
      return;
    }

    const [hour, minute] = this.config.analysisTime.split(':').map(Number);
    
    const scheduleNextAnalysis = () => {
      const now = moment().tz(this.config.timezone);
      const nextRun = moment().tz(this.config.timezone)
        .hour(hour)
        .minute(minute)
        .second(0)
        .millisecond(0);

      // 如果今天的时间已过，安排到明天
      if (nextRun.isSameOrBefore(now)) {
        nextRun.add(1, 'day');
      }

      const delay = nextRun.diff(now);
      
      this.log('info', `⏰ 下次分析时间: ${nextRun.format('YYYY-MM-DD HH:mm:ss')} JST`);
      
      this.scheduledAnalysis = setTimeout(async () => {
        try {
          await this.runAnalysis();
          scheduleNextAnalysis(); // 安排下次分析
        } catch (error) {
          this.log('error', '❌ 定时分析失败', { error: error.message });
          scheduleNextAnalysis(); // 即使失败也要安排下次分析
        }
      }, delay);
    };

    scheduleNextAnalysis();
  }

  /**
   * 获取智能体状态
   */
  async getStatus() {
    try {
      if (!this.agent) {
        return {
          status: 'not_initialized',
          message: '智能体未初始化'
        };
      }

      const agentStatus = await this.agent.getStatus();
      
      return {
        ...agentStatus,
        manager: {
          isRunning: this.isRunning,
          scheduledAnalysis: this.config.enableScheduledAnalysis,
          nextAnalysisTime: this.scheduledAnalysis ? 
            moment().tz(this.config.timezone).add(this.scheduledAnalysis._idleTimeout, 'ms').format('YYYY-MM-DD HH:mm:ss') : 
            null
        }
      };
    } catch (error) {
      return {
        status: 'error',
        error: error.message
      };
    }
  }

  /**
   * 健康检查
   */
  async healthCheck() {
    try {
      const status = await this.getStatus();
      
      if (status.status === 'active' && status.service?.status === 'connected') {
        this.log('info', '💚 健康检查通过');
        return { healthy: true, status };
      } else {
        this.log('warn', '💛 健康检查警告', status);
        return { healthy: false, status };
      }
    } catch (error) {
      this.log('error', '❤️ 健康检查失败', { error: error.message });
      return { healthy: false, error: error.message };
    }
  }

  /**
   * 优雅关闭
   */
  async shutdown() {
    try {
      this.log('info', '🛑 正在关闭日本股市智能体...');
      
      this.isRunning = false;
      
      // 清除定时任务
      if (this.scheduledAnalysis) {
        clearTimeout(this.scheduledAnalysis);
        this.scheduledAnalysis = null;
      }

      // 清理智能体资源
      if (this.agent) {
        await this.agent.cleanup();
        this.agent = null;
      }

      this.log('info', '✅ 日本股市智能体已关闭');
    } catch (error) {
      this.log('error', '❌ 关闭智能体时发生错误', { error: error.message });
    }
  }
}

// 主函数
async function main() {
  console.log('🚀 启动日本股市智能体管理器...');
  const manager = new JPStockAgentManager();
  
  // 处理命令行参数
  const args = process.argv.slice(2);
  const command = args[0] || 'start';
  console.log(`📋 执行命令: ${command}`);
  
  try {
    switch (command) {
      case 'start':
        await manager.initialize();
        manager.setupScheduledAnalysis();
        
        // 如果指定了日期，执行单次分析
        if (args[1]) {
          await manager.runAnalysis(args[1]);
        }
        break;
        
      case 'analyze':
        await manager.initialize();
        const analysisDate = args[1] || moment().tz('Asia/Tokyo').format('YYYY-MM-DD');
        await manager.runAnalysis(analysisDate);
        await manager.shutdown();
        process.exit(0);
        break;
        
      case 'status':
        await manager.initialize();
        const status = await manager.getStatus();
        console.log(JSON.stringify(status, null, 2));
        await manager.shutdown();
        process.exit(0);
        break;
        
      case 'health':
        await manager.initialize();
        const health = await manager.healthCheck();
        console.log(JSON.stringify(health, null, 2));
        await manager.shutdown();
        process.exit(health.healthy ? 0 : 1);
        break;
        
      default:
        console.log(`
使用方法:
  node start-jp-stock-agent.js start [date]     # 启动智能体（可选指定分析日期）
  node start-jp-stock-agent.js analyze [date]   # 执行单次分析
  node start-jp-stock-agent.js status           # 查看状态
  node start-jp-stock-agent.js health           # 健康检查
        `);
        process.exit(1);
    }
  } catch (error) {
    manager.log('error', '❌ 启动失败', { error: error.message });
    process.exit(1);
  }

  // 优雅关闭处理
  process.on('SIGINT', async () => {
    console.log('\n收到 SIGINT 信号，正在优雅关闭...');
    await manager.shutdown();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\n收到 SIGTERM 信号，正在优雅关闭...');
    await manager.shutdown();
    process.exit(0);
  });

  // 保持进程运行
  if (command === 'start') {
    console.log('🚀 日本股市智能体正在运行中...');
    console.log('按 Ctrl+C 停止');
    
    // 定期健康检查
    setInterval(async () => {
      await manager.healthCheck();
    }, 300000); // 每5分钟检查一次
  }
}

// 启动应用
if (import.meta.url.endsWith(process.argv[1]) || process.argv[1].endsWith('start-jp-stock-agent.js')) {
  main().catch(console.error);
}

export { JPStockAgentManager };