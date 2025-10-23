#!/usr/bin/env node

/**
 * 每日数字货币分析执行脚本
 * 用于命令行执行分析任务
 */

require('dotenv').config();
const DailyCryptoAnalysisAgent = require('../agents/daily-crypto-analysis.agent');

// 解析命令行参数
const args = process.argv.slice(2);
const options = {};

// 解析参数
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  
  if (arg === '--date' || arg === '-d') {
    options.date = args[i + 1];
    i++;
  } else if (arg === '--symbols' || arg === '-s') {
    options.coreSymbols = args[i + 1].split(',');
    i++;
  } else if (arg === '--sectors' || arg === '-sec') {
    options.focusSectors = parseInt(args[i + 1]);
    i++;
  } else if (arg === '--gainers' || arg === '-g') {
    options.topNGainers = parseInt(args[i + 1]);
    i++;
  } else if (arg === '--losers' || arg === '-l') {
    options.topNLosers = parseInt(args[i + 1]);
    i++;
  } else if (arg === '--help' || arg === '-h') {
    showHelp();
    process.exit(0);
  }
}

// 显示帮助信息
function showHelp() {
  console.log(`
每日数字货币分析执行脚本

用法:
  node scripts/run-analysis.js [选项]

选项:
  -d, --date <YYYY-MM-DD>     分析日期 (默认: 昨天)
  -s, --symbols <symbols>     核心币种，逗号分隔 (默认: BTC,ETH,BNB,SOL,XRP,ADA,AVAX,TON,DOGE)
  -sec, --sectors <number>    关注板块数量 (默认: 10)
  -g, --gainers <number>      涨幅榜数量 (默认: 10)
  -l, --losers <number>       跌幅榜数量 (默认: 10)
  -h, --help                  显示帮助信息

示例:
  # 分析昨天的数据
  node scripts/run-analysis.js

  # 分析指定日期
  node scripts/run-analysis.js --date 2024-01-15

  # 自定义参数分析
  node scripts/run-analysis.js --date 2024-01-15 --symbols BTC,ETH --sectors 5

环境变量:
  确保已配置以下环境变量:
  - DATABASE_URL: PostgreSQL 数据库连接
  - REDIS_URL: Redis 连接
  - DEEPSEEK_API_KEY: DeepSeek API 密钥
`);
}

// 获取默认日期（昨天）
function getDefaultDate() {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return yesterday.toISOString().split('T')[0];
}

// 主执行函数
async function runAnalysis() {
  try {
    // 设置默认日期
    const analysisDate = options.date || getDefaultDate();
    
    console.log('🚀 启动每日数字货币分析...');
    console.log(`📅 分析日期: ${analysisDate}`);
    
    if (options.coreSymbols) {
      console.log(`💰 核心币种: ${options.coreSymbols.join(', ')}`);
    }
    
    // 创建智能体实例
    const agent = new DailyCryptoAnalysisAgent(options);
    
    // 执行分析
    console.log('📊 开始执行分析...');
    const startTime = Date.now();
    
    const result = await agent.performDailyAnalysis(analysisDate, options);
    
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    
    if (result.success) {
      console.log('✅ 分析完成！');
      console.log(`⏱️  执行时间: ${duration} 秒`);
      console.log('\n📋 分析报告:');
      console.log('='.repeat(80));
      
      // 输出报告
      const report = result.report;
      console.log(`标题: ${report.title}`);
      console.log(`作者: ${report.author}`);
      console.log(`生成时间: ${result.generatedAt}`);
      console.log('\n摘要:');
      console.log(report.summary);
      console.log('\n正文:');
      console.log(report.content);
      
      console.log('\n📊 统计信息:');
      console.log(`- 标题长度: ${result.stats.titleLength} 字符`);
      console.log(`- 摘要长度: ${result.stats.summaryLength} 字符`);
      console.log(`- 正文长度: ${result.stats.contentLength} 字符`);
      console.log(`- 总长度: ${result.stats.totalLength} 字符`);
      
      // 保存到文件（可选）
      if (process.env.SAVE_REPORT === 'true') {
        const fs = require('fs');
        const path = require('path');
        
        const outputDir = path.join(__dirname, '../output');
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }
        
        const filename = `crypto-analysis-${analysisDate}.json`;
        const filepath = path.join(outputDir, filename);
        
        fs.writeFileSync(filepath, JSON.stringify(result, null, 2), 'utf8');
        console.log(`\n💾 报告已保存到: ${filepath}`);
      }
      
    } else {
      console.error('❌ 分析失败:');
      console.error(result.error);
      
      if (result.report) {
        console.log('\n📋 错误报告:');
        console.log('='.repeat(80));
        console.log(`标题: ${result.report.title}`);
        console.log(`摘要: ${result.report.summary}`);
        console.log(`内容: ${result.report.content}`);
      }
      
      process.exit(1);
    }
    
  } catch (error) {
    console.error('❌ 执行分析时发生错误:', error);
    process.exit(1);
  }
}

// 验证必需的环境变量
function validateEnvironment() {
  const required = ['DATABASE_URL', 'DEEPSEEK_API_KEY'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.error('❌ 缺少必需的环境变量:');
    missing.forEach(key => console.error(`   - ${key}`));
    console.error('\n请检查 .env 文件或设置环境变量');
    process.exit(1);
  }
}

// 主程序
async function main() {
  try {
    console.log('🔍 验证环境配置...');
    validateEnvironment();
    
    console.log('✅ 环境配置验证通过');
    await runAnalysis();
    
  } catch (error) {
    console.error('❌ 程序执行失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = { runAnalysis, validateEnvironment };