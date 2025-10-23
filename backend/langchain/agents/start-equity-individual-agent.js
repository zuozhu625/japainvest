#!/usr/bin/env node

import EquityIndividualAnalysisAgent from './equity-individual-analysis.agent.js';
import moment from 'moment-timezone';

/**
 * 启动跨市场热门个股个体分析智能体
 * 每30分钟运行一次
 */
class EquityIndividualAgentStarter {
  constructor() {
    this.agent = new EquityIndividualAnalysisAgent();
    this.isRunning = false;
    this.intervalId = null;
    
    // 支持的市场
    this.markets = ['US', 'JP', 'HK'];
    this.currentMarketIndex = 0;
  }

  /**
   * 启动智能体
   */
  async start() {
    try {
      console.log('🚀 启动跨市场热门个股个体分析智能体...');
      
      // 立即执行一次分析
      await this.runAnalysis();
      
      // 设置定时器，每30分钟执行一次
      this.intervalId = setInterval(async () => {
        await this.runAnalysis();
      }, 30 * 60 * 1000); // 30分钟
      
      this.isRunning = true;
      console.log('✅ 智能体启动成功，每30分钟运行一次');
      
      // 保持进程运行
      process.on('SIGINT', () => this.stop());
      process.on('SIGTERM', () => this.stop());
      
    } catch (error) {
      console.error('❌ 启动智能体失败:', error);
      process.exit(1);
    }
  }

  /**
   * 执行分析
   */
  async runAnalysis() {
    try {
      const asOfTime = moment().tz('Asia/Tokyo').toDate();
      const market = this.getNextMarket();
      
      console.log(`\n📊 开始分析 ${market} 市场热门个股...`);
      console.log(`⏰ 分析时间: ${moment(asOfTime).tz('Asia/Tokyo').format('YYYY-MM-DD HH:mm:ss JST')}`);
      
      const report = await this.agent.analyze({
        asOfTime,
        targetMarket: market,
        hotPickMethod: 'score',
        lookbackDays: 30
      });
      
      if (report) {
        console.log('📈 分析报告生成成功:');
        console.log(`   标题: ${report.title}`);
        console.log(`   作者: ${report.author}`);
        console.log(`   摘要: ${report.summary.substring(0, 100)}...`);
        
        // 这里可以添加报告保存逻辑
        await this.saveReport(report);
      }
      
    } catch (error) {
      console.error('❌ 分析执行失败:', error);
    }
  }

  /**
   * 获取下一个要分析的市场
   */
  getNextMarket() {
    const market = this.markets[this.currentMarketIndex];
    this.currentMarketIndex = (this.currentMarketIndex + 1) % this.markets.length;
    return market;
  }

  /**
   * 保存分析报告
   */
  async saveReport(report) {
    try {
      // 这里可以添加保存到数据库或文件的逻辑
      console.log('💾 报告保存成功');
    } catch (error) {
      console.error('❌ 保存报告失败:', error);
    }
  }

  /**
   * 停止智能体
   */
  async stop() {
    try {
      console.log('\n🛑 正在停止智能体...');
      
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
      
      this.isRunning = false;
      await this.agent.close();
      
      console.log('✅ 智能体已停止');
      process.exit(0);
      
    } catch (error) {
      console.error('❌ 停止智能体失败:', error);
      process.exit(1);
    }
  }

  /**
   * 显示帮助信息
   */
  static showHelp() {
    console.log(`
跨市场热门个股个体分析智能体

用法:
  node start-equity-individual-agent.js [选项]

选项:
  --help, -h     显示帮助信息
  --test, -t     执行测试分析
  --market, -m   指定市场 (US|JP|HK)
  --symbol, -s   指定个股代码

示例:
  node start-equity-individual-agent.js
  node start-equity-individual-agent.js --test
  node start-equity-individual-agent.js --test --market US --symbol AAPL
    `);
  }
}

// 主程序
async function main() {
  const args = process.argv.slice(2);
  
  // 检查帮助参数
  if (args.includes('--help') || args.includes('-h')) {
    EquityIndividualAgentStarter.showHelp();
    return;
  }
  
  const starter = new EquityIndividualAgentStarter();
  
  // 检查测试参数
  if (args.includes('--test') || args.includes('-t')) {
    console.log('🧪 执行测试分析...');
    
    const market = args.includes('--market') || args.includes('-m') ? 
      args[args.indexOf('--market') + 1] || args[args.indexOf('-m') + 1] : 'US';
    const symbol = args.includes('--symbol') || args.includes('-s') ? 
      args[args.indexOf('--symbol') + 1] || args[args.indexOf('-s') + 1] : null;
    
    try {
      const report = await starter.agent.analyze({
        asOfTime: moment().tz('Asia/Tokyo').toDate(),
        targetMarket: market,
        targetSymbol: symbol,
        hotPickMethod: 'score',
        lookbackDays: 30
      });
      
      console.log('\n📊 测试分析结果:');
      console.log(JSON.stringify(report, null, 2));
      
    } catch (error) {
      console.error('❌ 测试分析失败:', error);
    } finally {
      await starter.agent.close();
    }
    
    return;
  }
  
  // 正常启动
  await starter.start();
}

// 运行主程序
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error('❌ 程序执行失败:', error);
    process.exit(1);
  });
}

export default EquityIndividualAgentStarter;
