#!/usr/bin/env node

/**
 * 币圈每日币种分析智能体 API 服务
 * 端口: 8099
 * 功能: 数字货币个体分析
 */

import express from 'express';
import cors from 'cors';
import { CryptoIndividualAnalysisAgent } from './crypto-individual-analysis.agent.js';
import AnalysisStorageService from '../services/analysis-storage.service.js';
import { getPrismaClient } from '../../src/config/database.js';

const app = express();
const PORT = process.env.CRYPTO_INDIVIDUAL_PORT || 8099;

// 中间件配置
app.use(cors());
app.use(express.json());

// 智能体实例
let cryptoIndividualAgent = null;

// 初始化智能体
async function initializeAgent() {
  try {
    console.log('🚀 初始化币圈每日币种分析智能体...');
    cryptoIndividualAgent = new CryptoIndividualAnalysisAgent({
      lookbackDays: 30,
      minMcapUsd: 50000000,
      hotPickMethod: 'score'
    });
    await cryptoIndividualAgent.initialize();
    console.log('✅ 币圈每日币种分析智能体初始化完成');
  } catch (error) {
    console.error('❌ 智能体初始化失败:', error);
    process.exit(1);
  }
}

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'crypto-individual-agent',
    port: PORT,
    timestamp: new Date().toISOString(),
    agent_status: cryptoIndividualAgent ? 'initialized' : 'not_initialized'
  });
});

// 执行数字货币个体分析
app.post('/api/crypto-individual', async (req, res) => {
  try {
    console.log('📊 开始数字货币个体分析...');
    
    if (!cryptoIndividualAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const { asOfTime, targetSymbol, market = 'crypto' } = req.body;
    const analysisTime = asOfTime ? new Date(asOfTime) : new Date();
    
    const report = await cryptoIndividualAgent.performIndividualAnalysis(
      analysisTime,
      targetSymbol || null  // null表示自动选择热门币种
    );
    
    // 保存分析结果到数据库
    try {
      console.log('🔍 开始保存流程，report类型:', typeof report);
      console.log('🔍 report内容预览:', JSON.stringify(report).substring(0, 200));
      
      const storageService = new AnalysisStorageService();
      const prisma = getPrismaClient();
      
      // 获取或创建AI作者
      let author = await prisma.author.findFirst({
        where: { email: 'ai-crypto-analyst@financial-insight-jp.com' }
      });
      
      if (!author) {
        author = await prisma.author.create({
          data: {
            name: 'AI 暗号通貨アナリスト',
            email: 'ai-crypto-analyst@financial-insight-jp.com',
            title: 'AI 暗号通貨分析システム',
            verified: true
          }
        });
      }
      
      // 准备保存数据
      if (!report || !report.title) {
        console.log('⚠️ 分析结果无效，跳过保存。report:', !!report, 'title:', !!report?.title);
      } else {
        // 从title中提取symbol（格式：個別暗号資産レポート｜BTC｜...或類似格式）
        const titleMatch = report.title?.match(/｜([A-Z]+)｜/) || report.title?.match(/([A-Z]{2,10})/);
        const symbol = targetSymbol || titleMatch?.[1] || 'UNKNOWN';
        
        // 提取币种名称
        let symbolName = symbol;
        if (symbol === 'BTC') symbolName = 'Bitcoin';
        else if (symbol === 'ETH') symbolName = 'Ethereum';
        else if (symbol === 'NEAR') symbolName = 'NEAR Protocol';
        
        const storageData = {
          symbol: symbol,
          symbolName: symbolName,
          market: market,
          title: report.title,
          content: report.content,
          summary: report.summary,
          authorId: author.id,
          aiModel: 'deepseek-chat',
          dataSource: ['CoinGecko', 'Market Data'],
          language: 'ja'
        };
        
        const savedAnalysis = await storageService.saveCryptoIndividualAnalysis(storageData);
        console.log(`💾 数字货币分析已保存到数据库: ${savedAnalysis.id}`);
        
        await storageService.disconnect();
      }
    } catch (saveError) {
      console.error('⚠️ 保存到数据库失败:', saveError.message);
      // 不影响API响应
    }
    
    console.log('✅ 数字货币个体分析完成');
    res.json({
      success: true,
      data: report,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 数字货币个体分析失败:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// 获取热门币种候选
app.get('/api/crypto-individual/hot-candidates', async (req, res) => {
  try {
    if (!cryptoIndividualAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const hotCrypto = await cryptoIndividualAgent.selectHotCrypto();
    res.json({
      success: true,
      data: { hotCrypto },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 获取热门币种失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// 获取分析状态
app.get('/api/crypto-individual/status', async (req, res) => {
  try {
    if (!cryptoIndividualAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const status = await cryptoIndividualAgent.getStatus();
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
  if (cryptoIndividualAgent) {
    await cryptoIndividualAgent.cleanup();
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 收到SIGINT信号，开始优雅关闭...');
  if (cryptoIndividualAgent) {
    await cryptoIndividualAgent.cleanup();
  }
  process.exit(0);
});

// 启动服务器
async function startServer() {
  await initializeAgent();
  
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 币圈每日币种分析智能体API服务已启动`);
    console.log(`📡 服务地址: http://localhost:${PORT}`);
    console.log(`🏥 健康检查: http://localhost:${PORT}/health`);
    console.log(`📊 分析接口: http://localhost:${PORT}/api/crypto-individual`);
    console.log(`🔥 热门币种: http://localhost:${PORT}/api/crypto-individual/hot-candidates`);
  });
}

// 启动应用
startServer().catch(error => {
  console.error('❌ 服务启动失败:', error);
  process.exit(1);
});
