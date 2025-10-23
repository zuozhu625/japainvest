#!/usr/bin/env node

/**
 * 数字货币个体分析智能体启动脚本
 * 每30分钟对单一热门币种生成分析报告
 */

import { CryptoIndividualAnalysisAgent } from './crypto-individual-analysis.agent.js';
import moment from 'moment-timezone';
import fs from 'fs';
import path from 'path';

class CryptoIndividualAgentStarter {
  constructor() {
    this.agent = null;
    this.isRunning = false;
    this.analysisTimer = null;
  }

  /**
   * 初始化智能体
   */
  async initialize() {
    try {
      console.log('🚀 正在初始化数字货币个体分析智能体...');
      
      // 创建智能体实例
      this.agent = new CryptoIndividualAnalysisAgent({
        lookbackDays: 30,
        minMcapUsd: 50000000, // 5000万美元
        minVolumeUsd: 2000000, // 200万美元
        hotPickMethod: 'score' // 按热度分数选择
      });

      // 初始化智能体
      await this.agent.initialize();
      
      console.log('✅ 数字货币个体分析智能体初始化完成');
      return true;
    } catch (error) {
      console.error('❌ 数字货币个体分析智能体初始化失败:', error);
      throw error;
    }
  }

  /**
   * 执行单次分析
   * @param {string} targetSymbol - 目标币种符号
   */
  async performAnalysis(targetSymbol = null) {
    try {
      if (!this.agent) {
        throw new Error('智能体未初始化');
      }

      const asOfTime = moment().tz('Asia/Tokyo').format('YYYY-MM-DD HH:mm:ss');
      console.log(`📊 开始执行数字货币个体分析 - 时间: ${asOfTime}, 币种: ${targetSymbol || '自动选择'}`);

      // 执行分析
      const result = await this.agent.performIndividualAnalysis(asOfTime, targetSymbol);
      
      console.log('✅ 数字货币个体分析完成');
      console.log('📋 分析结果:');
      console.log(`   标题: ${result.title}`);
      console.log(`   币种: ${targetSymbol || '自动选择'}`);
      console.log(`   作者: ${result.author}`);
      console.log(`   生成时间: ${result.timestamp}`);

      // 保存报告到文件
      await this.saveReport(result, targetSymbol || 'auto');
      
      return result;
    } catch (error) {
      console.error('❌ 数字货币个体分析执行失败:', error);
      throw error;
    }
  }

  /**
   * 保存报告到文件
   * @param {Object} report - 分析报告
   * @param {string} symbol - 币种符号
   */
  async saveReport(report, symbol) {
    try {
      // 确保输出目录存在
      const outputDir = path.join(process.cwd(), 'output', 'individual-reports');
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      const timestamp = moment().tz('Asia/Tokyo').format('YYYY-MM-DD_HH-mm');
      const filename = `${timestamp}_${symbol}_individual_analysis`;

      // 保存JSON格式报告
      const jsonPath = path.join(outputDir, `${filename}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
      console.log(`💾 JSON报告已保存: ${jsonPath}`);

      // 保存Markdown格式报告
      const mdPath = path.join(outputDir, `${filename}.md`);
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
**分析时间**: ${report.analysisTime}  
**作者**: ${report.author}

## 摘要

${report.summary}

## 详细分析

${report.content}

---
*本报告由 DeepSeek AI 数字货币个体分析智能体自动生成*
`;
  }

  /**
   * 启动定时分析（每30分钟）
   */
  startScheduledAnalysis() {
    if (this.isRunning) {
      console.log('⚠️ 定时分析已在运行中');
      return;
    }

    this.isRunning = true;
    console.log('⏰ 启动定时分析 - 间隔: 30分钟');

    // 立即执行一次分析
    this.performAnalysis().catch(error => {
      console.error('❌ 首次分析失败:', error);
    });

    // 设置定时器（30分钟 = 30 * 60 * 1000 毫秒）
    this.analysisTimer = setInterval(async () => {
      try {
        await this.performAnalysis();
      } catch (error) {
        console.error('❌ 定时分析失败:', error);
      }
    }, 30 * 60 * 1000);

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
      nextAnalysis: this.isRunning ? '每30分钟执行一次' : '未启动',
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
      
      console.log('✅ 数字货币个体分析智能体资源清理完成');
    } catch (error) {
      console.error('❌ 清理资源失败:', error);
    }
  }
}

// 主函数
async function main() {
  const starter = new CryptoIndividualAgentStarter();
  
  try {
    // 初始化
    await starter.initialize();
    
    // 获取命令行参数
    const args = process.argv.slice(2);
    const command = args[0];
    
    switch (command) {
      case 'analyze':
        // 执行单次分析
        const targetSymbol = args[1] || null;
        await starter.performAnalysis(targetSymbol);
        break;
        
      case 'schedule':
        // 启动定时分析
        starter.startScheduledAnalysis();
        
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
        console.log('📊 数字货币个体分析智能体状态:');
        console.log(JSON.stringify(starter.getStatus(), null, 2));
        break;
        
      default:
        console.log('📖 数字货币个体分析智能体使用说明:');
        console.log('  node start-crypto-individual-agent.js analyze [币种符号]  - 执行单次分析');
        console.log('  node start-crypto-individual-agent.js schedule  - 启动定时分析（每30分钟）');
        console.log('  node start-crypto-individual-agent.js status  - 显示状态');
        console.log('');
        console.log('示例:');
        console.log('  node start-crypto-individual-agent.js analyze BTC-USD');
        console.log('  node start-crypto-individual-agent.js analyze  # 自动选择热门币种');
        console.log('  node start-crypto-individual-agent.js schedule');
        break;
    }
    
  } catch (error) {
    console.error('❌ 数字货币个体分析智能体启动失败:', error);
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

export { CryptoIndividualAgentStarter };
