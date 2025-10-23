/**
 * 每日数字货币行情分析智能体 - 主入口文件
 * 启动 API 服务器和智能体服务
 */

require('dotenv').config();
const CryptoAnalysisAPI = require('./api/crypto-analysis.api');

// 配置选项
const config = {
  port: process.env.CRYPTO_ANALYSIS_PORT || 3001,
  agentConfig: {
    // 核心币种配置
    coreSymbols: process.env.CORE_SYMBOLS?.split(',') || 
                 ["BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "AVAX", "TON", "DOGE"],
    
    // 分析参数
    focusSectors: parseInt(process.env.FOCUS_SECTORS) || 10,
    topNGainers: parseInt(process.env.TOP_N_GAINERS) || 10,
    topNLosers: parseInt(process.env.TOP_N_LOSERS) || 10,
    minMcapUsd: parseInt(process.env.MIN_MCAP_USD) || 50000000,
    minVolumeUsd: parseInt(process.env.MIN_VOLUME_USD) || 2000000,
    
    // 输出配置
    outputLanguage: "ja",
    dateFormat: "YYYY年M月D日（ddd）JST",
    fundFlowMethodLabel: "Flow Proxy（当日出来高 / 7日平均 − 1）"
  }
};

// 全局错误处理
process.on('uncaughtException', (error) => {
  console.error('❌ 未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ 未处理的 Promise 拒绝:', reason);
  console.error('Promise:', promise);
  process.exit(1);
});

// 优雅关闭处理
let server = null;
let api = null;

const gracefulShutdown = async (signal) => {
  console.log(`\n📡 收到 ${signal} 信号，开始优雅关闭...`);
  
  if (server && api) {
    try {
      await api.stop(server);
      console.log('✅ 服务器已优雅关闭');
      process.exit(0);
    } catch (error) {
      console.error('❌ 关闭服务器时出错:', error);
      process.exit(1);
    }
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// 启动应用
async function startApplication() {
  try {
    console.log('🚀 启动每日数字货币行情分析智能体...');
    console.log('📊 配置信息:');
    console.log(`   - 端口: ${config.port}`);
    console.log(`   - 核心币种: ${config.agentConfig.coreSymbols.join(', ')}`);
    console.log(`   - 关注板块数: ${config.agentConfig.focusSectors}`);
    console.log(`   - 输出语言: ${config.agentConfig.outputLanguage}`);
    console.log(`   - 环境: ${process.env.NODE_ENV || 'development'}`);
    
    // 创建 API 实例
    api = new CryptoAnalysisAPI(config);
    
    // 启动服务器
    server = await api.start();
    
    console.log('✅ 应用启动成功！');
    console.log('📝 可用的 API 端点:');
    console.log(`   - GET  http://localhost:${config.port}/api/v1/health`);
    console.log(`   - GET  http://localhost:${config.port}/api/v1/status`);
    console.log(`   - POST http://localhost:${config.port}/api/v1/analysis/daily`);
    console.log(`   - POST http://localhost:${config.port}/api/v1/analysis/batch`);
    console.log(`   - GET  http://localhost:${config.port}/api/v1/config`);
    console.log(`   - GET  http://localhost:${config.port}/api/v1/docs`);
    
  } catch (error) {
    console.error('❌ 应用启动失败:', error);
    process.exit(1);
  }
}

// 启动应用
startApplication();