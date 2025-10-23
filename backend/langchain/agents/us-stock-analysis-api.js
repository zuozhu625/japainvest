#!/usr/bin/env node

/**
 * 美股市场每日分析智能体 API 服务
 * 端口: 8096
 * 功能: 美股市场每日分析
 */

import express from 'express';
import cors from 'cors';
import { USStockDailyAnalysisAgent } from './us-stock-daily-analysis.agent.js';
import AnalysisStorageService from '../services/analysis-storage.service.js';
import { getPrismaClient } from '../../src/config/database.js';

const app = express();
const PORT = process.env.US_STOCK_ANALYSIS_PORT || 8096;

// 中间件配置
app.use(cors());
app.use(express.json());

// 智能体实例
let usStockAnalysisAgent = null;

// 初始化智能体
async function initializeAgent() {
  try {
    console.log('🚀 初始化美股市场每日分析智能体...');
    usStockAnalysisAgent = new USStockDailyAnalysisAgent();
    await usStockAnalysisAgent.initialize();
    console.log('✅ 美股市场每日分析智能体初始化完成');
  } catch (error) {
    console.error('❌ 智能体初始化失败:', error);
    process.exit(1);
  }
}

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'us-stock-analysis-agent',
    port: PORT,
    timestamp: new Date().toISOString(),
    agent_status: usStockAnalysisAgent ? 'initialized' : 'not_initialized'
  });
});

// 执行美股市场分析
app.post('/api/us-stock-analysis', async (req, res) => {
  try {
    console.log('📊 开始美股市场分析...');
    
    if (!usStockAnalysisAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const { asOfTime } = req.body;
    const analysisTime = asOfTime ? new Date(asOfTime) : new Date();
    
    const report = await usStockAnalysisAgent.performDailyAnalysis(analysisTime);
    
    // 保存分析结果到数据库
    try {
      console.log('🔍 开始保存美股分析到数据库...');
      
      const storageService = new AnalysisStorageService();
      const prisma = getPrismaClient();
      
      // 获取或创建AI作者
      let author = await prisma.author.findFirst({
        where: { email: 'ai-us-stock-expert@financial-insight-jp.com' }
      });
      
      if (!author) {
        author = await prisma.author.create({
          data: {
            name: 'AI 米国株式エキスパート',
            email: 'ai-us-stock-expert@financial-insight-jp.com',
            title: 'AI 米国株式市場分析システム',
            verified: true
          }
        });
      }
      
      // 准备保存数据
      if (!report || !report.title) {
        console.log('⚠️ 美股分析结果无效，跳过保存');
      } else {
        const storageData = {
          analysisType: 'market_overview',
          market: 'US',
          title: report.title,
          content: report.content,
          summary: report.summary,
          symbols: report.symbols || [],
          sectors: report.sectors || [],
          timeframe: 'daily',
          marketOutlook: report.marketOutlook || 'neutral',
          keyInsights: report.keyInsights || [],
          recommendations: report.recommendations || [],
          riskFactors: report.riskFactors || [],
          indexLevel: report.indexLevel,
          indexChange: report.indexChange,
          totalVolume: report.totalVolume,
          technicalSummary: report.technicalSummary,
          sentimentAnalysis: report.sentimentAnalysis,
          sectorPerformance: report.sectorPerformance,
          authorId: author.id,
          aiModel: 'deepseek-chat',
          dataSource: ['EODHD', 'Market Data', 'Financial APIs'],
          language: 'ja',
          publishedAt: new Date()
        };
        
        const savedAnalysis = await storageService.saveStockExpertAnalysis(storageData);
        console.log(`💾 美股分析已保存到数据库: ${savedAnalysis.id}`);
        
        await storageService.disconnect();
      }
    } catch (saveError) {
      console.error('⚠️ 保存美股分析到数据库失败:', saveError.message);
      // 不影响API响应
    }
    
    console.log('✅ 美股市场分析完成');
    res.json({
      success: true,
      data: report,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 美股市场分析失败:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// 获取分析状态
app.get('/api/us-stock-analysis/status', async (req, res) => {
  try {
    if (!usStockAnalysisAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const status = await usStockAnalysisAgent.getStatus();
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
  if (usStockAnalysisAgent) {
    await usStockAnalysisAgent.cleanup();
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 收到SIGINT信号，开始优雅关闭...');
  if (usStockAnalysisAgent) {
    await usStockAnalysisAgent.cleanup();
  }
  process.exit(0);
});

// 启动服务器
async function startServer() {
  await initializeAgent();
  
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 美股市场每日分析智能体API服务已启动`);
    console.log(`📡 服务地址: http://localhost:${PORT}`);
    console.log(`🏥 健康检查: http://localhost:${PORT}/health`);
    console.log(`📊 分析接口: http://localhost:${PORT}/api/us-stock-analysis`);
  });
}

// 启动应用
startServer().catch(error => {
  console.error('❌ 服务启动失败:', error);
  process.exit(1);
});
