#!/usr/bin/env node

/**
 * 美股智能体启动脚本
 * 启动美股每日分析智能体
 */

import { USStockDailyAnalysisAgent } from './us-stock-daily-analysis.agent.js';
import { logger } from '../../src/utils/logger.js';
import cron from 'node-cron';

class USStockAgentStarter {
  constructor() {
    this.agent = null;
    this.isRunning = false;
  }

  /**
   * 启动美股智能体
   */
  async start() {
    try {
      logger.info('🚀 启动美股智能体...');
      
      this.agent = new USStockDailyAnalysisAgent();
      await this.agent.initialize();
      
      // 设置定时任务 - 每个交易日的美国东部时间下午4:30（收盘后30分钟）
      // 转换为JST时间：美国东部时间下午4:30 = JST早上5:30（夏令时）或6:30（冬令时）
      // 这里使用JST早上6:00作为统一时间
      cron.schedule('0 6 * * 1-5', async () => {
        if (!this.isRunning) {
          await this.runDailyAnalysis();
        }
      }, {
        timezone: 'Asia/Tokyo'
      });

      // 也可以手动触发分析（用于测试）
      if (process.argv.includes('--run-now')) {
        await this.runDailyAnalysis();
      }

      logger.info('✅ 美股智能体启动成功');
      this.setupGracefulShutdown();
      
    } catch (error) {
      logger.error('❌ 美股智能体启动失败:', error);
      process.exit(1);
    }
  }

  /**
   * 执行每日分析
   */
  async runDailyAnalysis() {
    if (this.isRunning) {
      logger.warn('美股分析正在进行中，跳过本次执行');
      return;
    }

    this.isRunning = true;
    
    try {
      logger.info('📊 开始执行美股每日分析...');
      
      const today = new Date();
      const jstDate = new Date(today.toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }));
      
      // 检查是否为交易日（周一到周五），除非使用--force参数
      const dayOfWeek = jstDate.getDay();
      const forceRun = process.argv.includes('--force');
      if ((dayOfWeek === 0 || dayOfWeek === 6) && !forceRun) {
        logger.info('今日为周末，跳过美股分析（使用 --force 参数可强制执行）');
        return;
      }

      const analysisParams = {
        as_of_date: jstDate,
        core_symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "AVGO", "AMD"],
        focus_sectors: 10,
        top_n_gainers: 10,
        top_n_losers: 10,
        min_mcap_usd: 2_000_000_000,
        min_turnover_usd: 50_000_000,
        date_format: "YYYY年M月D日（ddd）JST",
        fund_flow_label: "资金流口径＝ETF 申赎流入/流出，若无则采用成交量偏离度(20D)代理"
      };

      const result = await this.agent.performDailyAnalysis(analysisParams);
      
      if (result.success) {
        logger.info('✅ 美股每日分析完成');
        logger.info(`📄 报告标题: ${result.report.title}`);
      } else {
        logger.error('❌ 美股每日分析失败:', result.error);
      }
      
    } catch (error) {
      logger.error('❌ 执行美股每日分析时发生错误:', error);
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * 设置优雅关闭
   */
  setupGracefulShutdown() {
    const shutdown = async () => {
      logger.info('🛑 正在关闭美股智能体...');
      
      if (this.agent) {
        await this.agent.cleanup();
      }
      
      logger.info('✅ 美股智能体已关闭');
      process.exit(0);
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
    process.on('SIGUSR2', shutdown);
  }
}

// 启动美股智能体
const starter = new USStockAgentStarter();
starter.start().catch(error => {
  logger.error('美股智能体启动失败:', error);
  process.exit(1);
});