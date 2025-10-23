#!/usr/bin/env node

/**
 * 数字货币市场分析智能体 API 服务
 * 端口: 8095
 * 功能: 数字货币市场每日分析
 */

import express from 'express';
import cors from 'cors';
import DailyCryptoAnalysisAgent from './daily-crypto-analysis.agent.js';

const app = express();
const PORT = process.env.CRYPTO_ANALYSIS_PORT || 8095;

// 中间件配置
app.use(cors());
app.use(express.json());

// 智能体实例
let cryptoAnalysisAgent = null;

// 初始化智能体
async function initializeAgent() {
  try {
    console.log('🚀 初始化数字货币市场分析智能体...');
    cryptoAnalysisAgent = new DailyCryptoAnalysisAgent();
    await cryptoAnalysisAgent.initialize();
    console.log('✅ 数字货币市场分析智能体初始化完成');
  } catch (error) {
    console.error('❌ 智能体初始化失败:', error);
    process.exit(1);
  }
}

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'crypto-analysis-agent',
    port: PORT,
    timestamp: new Date().toISOString(),
    agent_status: cryptoAnalysisAgent ? 'initialized' : 'not_initialized'
  });
});

// 执行数字货币市场分析
app.post('/api/crypto-analysis', async (req, res) => {
  try {
    console.log('📊 开始数字货币市场分析...');
    
    if (!cryptoAnalysisAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const { asOfTime } = req.body;
    const analysisTime = asOfTime ? new Date(asOfTime) : new Date();
    
    const report = await cryptoAnalysisAgent.performDailyAnalysis(analysisTime);
    
    console.log('✅ 数字货币市场分析完成');
    res.json({
      success: true,
      data: report,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 数字货币市场分析失败:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// 获取分析状态
app.get('/api/crypto-analysis/status', async (req, res) => {
  try {
    if (!cryptoAnalysisAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const status = await cryptoAnalysisAgent.getStatus();
    res.json({
      success: true,
      data: status,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 获取状态失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// 错误处理中间件
app.use((error, req, res, next) => {
  console.error('🚨 服务器错误:', error);
  res.status(500).json({
    success: false,
    error: '内部服务器错误',
    timestamp: new Date().toISOString()
  });
});

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: '接口不存在',
    path: req.originalUrl
  });
});

// 优雅关闭处理
process.on('SIGTERM', async () => {
  console.log('🛑 收到SIGTERM信号，开始优雅关闭...');
  if (cryptoAnalysisAgent) {
    await cryptoAnalysisAgent.cleanup();
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 收到SIGINT信号，开始优雅关闭...');
  if (cryptoAnalysisAgent) {
    await cryptoAnalysisAgent.cleanup();
  }
  process.exit(0);
});

// 启动服务器
async function startServer() {
  await initializeAgent();
  
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 数字货币市场分析智能体API服务已启动`);
    console.log(`📡 服务地址: http://localhost:${PORT}`);
    console.log(`🏥 健康检查: http://localhost:${PORT}/health`);
    console.log(`📊 分析接口: http://localhost:${PORT}/api/crypto-analysis`);
  });
}

// 启动应用
startServer().catch(error => {
  console.error('❌ 服务启动失败:', error);
  process.exit(1);
});
