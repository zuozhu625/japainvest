/**
 * 港股每日分析智能体启动脚本
 * 启动港股市场每日行情分析智能体
 */

import { HKStockDailyAnalysisAgent } from './hk-stock-daily-analysis.agent.js';
import moment from 'moment-timezone';
import fs from 'fs';
import path from 'path';

class HKStockAgentStarter {
  constructor() {
    this.agent = null;
    this.isRunning = false;
  }

  /**
   * 初始化智能体
   */
  async initialize() {
    try {
      console.log('🚀 正在初始化港股分析智能体...');
      
      // 创建智能体实例
      this.agent = new HKStockDailyAnalysisAgent({
        coreSymbols: ["0700.HK", "9988.HK", "3690.HK", "1810.HK", "1211.HK", "2382.HK", "1024.HK", "9618.HK", "2018.HK", "2269.HK"],
        focusSectors: 10,
        topNGainers: 10,
        topNLosers: 10,
        minMcapHkd: 10000000000, // 100亿港元
        minTurnoverHkd: 100000000 // 1亿港元
      });

      // 初始化智能体
      await this.agent.initialize();
      
      console.log('✅ 港股分析智能体初始化完成');
      return true;
    } catch (error) {
      console.error('❌ 港股分析智能体初始化失败:', error);
      throw error;
    }
  }

  /**
   * 执行单次分析
   * @param {string} date - 分析日期 (YYYY-MM-DD)
   */
  async performAnalysis(date = null) {
    try {
      if (!this.agent) {
        throw new Error('智能体未初始化');
      }

      const analysisDate = date || moment().tz('Asia/Hong_Kong').format('YYYY-MM-DD');
      console.log(`📊 开始执行港股分析 - 日期: ${analysisDate}`);

      // 执行分析
      const result = await this.agent.performDailyAnalysis(analysisDate);
      
      console.log('✅ 港股分析完成');
      console.log('📋 分析结果:');
      console.log(`   标题: ${result.title}`);
      console.log(`   摘要: ${result.summary}`);
      console.log(`   作者: ${result.author}`);
      console.log(`   生成时间: ${result.timestamp}`);

      // 保存报告到文件
      await this.saveReport(result, analysisDate);
      
      return result;
    } catch (error) {
      console.error('❌ 港股分析执行失败:', error);
      throw error;
    }
  }

  /**
   * 保存报告到文件
   * @param {Object} report - 分析报告
   * @param {string} date - 分析日期
   */
  async saveReport(report, date) {
    try {
      // 确保输出目录存在
      const outputDir = path.join(process.cwd(), 'output', 'daily-reports');
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // 保存JSON格式报告
      const jsonPath = path.join(outputDir, `${date}_hk-stock_analysis.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
      console.log(`💾 JSON报告已保存: ${jsonPath}`);

      // 保存Markdown格式报告
      const mdPath = path.join(outputDir, `${date}_hk-stock_analysis.md`);
      const mdContent = this.formatMarkdownReport(report);
      fs.writeFileSync(mdPath, mdContent, 'utf8');
      console.log(`📄 Markdown报告已保存: ${mdPath}`);

    } catch (error) {
      console.error('❌ 保存报告失败:', error);
    }
  }

  /**
   * 格式化Markdown报告
   * @param {Object} report - 分析报告
   * @returns {string} Markdown内容
   */
  formatMarkdownReport(report) {
    return `# ${report.title}

**生成时间**: ${report.timestamp}  
**分析日期**: ${report.asOfDate}  
**作者**: ${report.author}

## 摘要

${report.summary}

## 详细分析

${report.content}

## 元数据

- **核心股票**: ${report.metadata?.coreSymbols?.join(', ') || 'N/A'}
- **分析参数**: 
  - 关注板块数: ${report.metadata?.analysisParams?.focusSectors || 'N/A'}
  - 涨幅榜数量: ${report.metadata?.analysisParams?.topNGainers || 'N/A'}
  - 跌幅榜数量: ${report.metadata?.analysisParams?.topNLosers || 'N/A'}
  - 最小市值: ${report.metadata?.analysisParams?.minMcapHkd || 'N/A'} 港元
  - 最小成交额: ${report.metadata?.analysisParams?.minTurnoverHkd || 'N/A'} 港元

---
*本报告由 DeepSeek AI 香港股市分析智能体自动生成*
`;
  }

  /**
   * 启动定时分析
   * @param {number} intervalMinutes - 分析间隔（分钟）
   */
  startScheduledAnalysis(intervalMinutes = 60) {
    if (this.isRunning) {
      console.log('⚠️ 定时分析已在运行中');
      return;
    }

    this.isRunning = true;
    console.log(`⏰ 启动定时分析 - 间隔: ${intervalMinutes} 分钟`);

    // 立即执行一次分析
    this.performAnalysis().catch(error => {
      console.error('❌ 首次分析失败:', error);
    });

    // 设置定时器
    this.analysisTimer = setInterval(async () => {
      try {
        await this.performAnalysis();
      } catch (error) {
        console.error('❌ 定时分析失败:', error);
      }
    }, intervalMinutes * 60 * 1000);

    console.log('✅ 定时分析已启动');
  }

  /**
   * 停止定时分析
   */
  stopScheduledAnalysis() {
    if (this.analysisTimer) {
      clearInterval(this.analysisTimer);
      this.analysisTimer = null;
    }
    this.isRunning = false;
    console.log('⏹️ 定时分析已停止');
  }

  /**
   * 获取智能体状态
   */
  getStatus() {
    return {
      agent: this.agent ? this.agent.getStatus() : null,
      isRunning: this.isRunning,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 清理资源
   */
  async cleanup() {
    try {
      this.stopScheduledAnalysis();
      
      if (this.agent) {
        await this.agent.cleanup();
      }
      
      console.log('✅ 港股智能体资源清理完成');
    } catch (error) {
      console.error('❌ 清理资源失败:', error);
    }
  }
}

// 主函数
async function main() {
  const starter = new HKStockAgentStarter();
  
  try {
    // 初始化
    await starter.initialize();
    
    // 获取命令行参数
    const args = process.argv.slice(2);
    const command = args[0];
    
    switch (command) {
      case 'analyze':
        // 执行单次分析
        const date = args[1] || null;
        await starter.performAnalysis(date);
        break;
        
      case 'schedule':
        // 启动定时分析
        const interval = parseInt(args[1]) || 60;
        starter.startScheduledAnalysis(interval);
        
        // 保持进程运行
        process.on('SIGINT', async () => {
          console.log('\n🛑 收到停止信号，正在清理资源...');
          await starter.cleanup();
          process.exit(0);
        });
        
        // 保持进程运行
        setInterval(() => {}, 1000);
        break;
        
      case 'status':
        // 显示状态
        console.log('📊 港股智能体状态:');
        console.log(JSON.stringify(starter.getStatus(), null, 2));
        break;
        
      default:
        console.log('📖 港股智能体使用说明:');
        console.log('  node start-hk-stock-agent.js analyze [日期]  - 执行单次分析');
        console.log('  node start-hk-stock-agent.js schedule [间隔分钟]  - 启动定时分析');
        console.log('  node start-hk-stock-agent.js status  - 显示状态');
        console.log('');
        console.log('示例:');
        console.log('  node start-hk-stock-agent.js analyze 2024-01-15');
        console.log('  node start-hk-stock-agent.js schedule 30');
        break;
    }
    
  } catch (error) {
    console.error('❌ 港股智能体启动失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error('❌ 主函数执行失败:', error);
    process.exit(1);
  });
}

export { HKStockAgentStarter };
