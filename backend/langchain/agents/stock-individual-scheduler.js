#!/usr/bin/env node

/**
 * 股票个体分析定时调度器
 * 功能：每小时执行一次股票个体分析
 */

import axios from 'axios';

const API_URL = 'http://localhost:8100/api/stock-individual';
const INTERVAL_MS = 60 * 60 * 1000; // 1小时

// 市场和股票池（轮流分析）
const STOCK_POOL = [
  { market: 'US', symbol: 'AAPL', name: '苹果' },
  { market: 'US', symbol: 'MSFT', name: '微软' },
  { market: 'US', symbol: 'GOOGL', name: '谷歌' },
  { market: 'US', symbol: 'TSLA', name: '特斯拉' },
  { market: 'US', symbol: 'NVDA', name: '英伟达' },
  { market: 'JP', symbol: '7203', name: '丰田汽车' },
  { market: 'JP', symbol: '6758', name: '索尼' },
  { market: 'JP', symbol: '9984', name: '软银集团' },
  { market: 'HK', symbol: '0700.HK', name: '腾讯控股' },
  { market: 'HK', symbol: '0941.HK', name: '中国移动' }
];

let currentIndex = 0;

async function executeAnalysis() {
  try {
    const target = STOCK_POOL[currentIndex];
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🚀 开始执行股票个体分析 - ${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Tokyo' })}`);
    console.log(`📊 目标股票: ${target.name} (${target.symbol})`);
    console.log(`🌏 市场: ${target.market}`);
    console.log(`${'='.repeat(60)}\n`);
    
    const response = await axios.post(API_URL, {
      targetMarket: target.market,
      targetSymbol: target.symbol,
      asOfTime: new Date().toISOString()
    }, {
      timeout: 5 * 60 * 1000 // 5分钟超时
    });
    
    if (response.data.success) {
      console.log(`✅ 分析完成: ${target.name}`);
      console.log(`📝 报告ID: ${response.data.analysisId || 'N/A'}`);
      console.log(`⏰ 下次分析将在1小时后执行\n`);
    } else {
      console.log(`⚠️ 分析失败: ${response.data.error || '未知错误'}\n`);
    }
    
    // 切换到下一个股票
    currentIndex = (currentIndex + 1) % STOCK_POOL.length;
    
  } catch (error) {
    console.error(`❌ 执行分析时发生错误:`, error.message);
    if (error.response) {
      console.error(`   状态码: ${error.response.status}`);
      console.error(`   错误详情:`, error.response.data);
    }
  }
}

async function startScheduler() {
  console.log('🎯 股票个体分析定时调度器已启动');
  console.log(`📅 执行间隔: 每小时一次`);
  console.log(`🎲 股票池: ${STOCK_POOL.length}只股票 (${STOCK_POOL.map(s => s.symbol).join(', ')})`);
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

