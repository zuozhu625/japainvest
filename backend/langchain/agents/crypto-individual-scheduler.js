#!/usr/bin/env node

/**
 * 数字货币个体分析定时调度器
 * 功能：每小时执行一次数字货币个体分析
 */

import axios from 'axios';

const API_URL = 'http://localhost:8099/api/crypto-individual';
const INTERVAL_MS = 60 * 60 * 1000; // 1小时

// 币种池（轮流分析）
const CRYPTO_SYMBOLS = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'DOGE', 'AVAX', 'DOT', 'MATIC'];
let currentIndex = 0;

async function executeAnalysis() {
  try {
    const targetSymbol = CRYPTO_SYMBOLS[currentIndex];
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🚀 开始执行数字货币个体分析 - ${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Tokyo' })}`);
    console.log(`📊 目标币种: ${targetSymbol}`);
    console.log(`${'='.repeat(60)}\n`);
    
    const response = await axios.post(API_URL, {
      targetSymbol,
      asOfTime: new Date().toISOString()
    }, {
      timeout: 5 * 60 * 1000 // 5分钟超时
    });
    
    if (response.data.success) {
      console.log(`✅ 分析完成: ${targetSymbol}`);
      console.log(`📝 报告ID: ${response.data.analysisId || 'N/A'}`);
      console.log(`⏰ 下次分析将在1小时后执行\n`);
    } else {
      console.log(`⚠️ 分析失败: ${response.data.error || '未知错误'}\n`);
    }
    
    // 切换到下一个币种
    currentIndex = (currentIndex + 1) % CRYPTO_SYMBOLS.length;
    
  } catch (error) {
    console.error(`❌ 执行分析时发生错误:`, error.message);
    if (error.response) {
      console.error(`   状态码: ${error.response.status}`);
      console.error(`   错误详情:`, error.response.data);
    }
  }
}

async function startScheduler() {
  console.log('🎯 数字货币个体分析定时调度器已启动');
  console.log(`📅 执行间隔: 每小时一次`);
  console.log(`🎲 币种池: ${CRYPTO_SYMBOLS.join(', ')}`);
  console.log(`🔗 API地址: ${API_URL}\n`);
  
  // 立即执行一次
  await executeAnalysis();
  
  // 设置定时任务
  setInterval(executeAnalysis, INTERVAL_MS);
  
  // 保持进程运行
  process.stdin.resume();
}

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('\n🛑 收到SIGTERM信号，正在关闭...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\n🛑 收到SIGINT信号，正在关闭...');
  process.exit(0);
});

// 启动调度器
startScheduler().catch(error => {
  console.error('❌ 调度器启动失败:', error);
  process.exit(1);
});

