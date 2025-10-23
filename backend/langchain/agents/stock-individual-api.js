#!/usr/bin/env node

/**
 * 股市每日个股分析智能体 API 服务
 * 端口: 8100
 * 功能: 股票个体分析（美股/日股/港股）
 */

import express from 'express';
import cors from 'cors';
import EquityIndividualAnalysisAgentV2 from './equity-individual-analysis.agent.v2.js';
import AnalysisStorageService from '../services/analysis-storage.service.js';
import { getPrismaClient } from '../../src/config/database.js';

const app = express();
const PORT = process.env.STOCK_INDIVIDUAL_PORT || 8100;

// 中间件配置
app.use(cors());
app.use(express.json());

// 智能体实例
let stockIndividualAgent = null;

// 初始化智能体
async function initializeAgent() {
  try {
    console.log('🚀 初始化股市每日个股分析智能体...');
    stockIndividualAgent = new EquityIndividualAnalysisAgentV2({
      lookbackDays: 30,
      hotPickMethod: 'score'
    });
    await stockIndividualAgent.initialize();
    console.log('✅ 股市每日个股分析智能体初始化完成');
  } catch (error) {
    console.error('❌ 智能体初始化失败:', error);
    process.exit(1);
  }
}

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'stock-individual-agent',
    port: PORT,
    timestamp: new Date().toISOString(),
    agent_status: stockIndividualAgent ? 'initialized' : 'not_initialized'
  });
});

// 执行股票个体分析
app.post('/api/stock-individual', async (req, res) => {
  try {
    console.log('📊 开始股票个体分析...');
    
    if (!stockIndividualAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const { 
      asOfTime, 
      targetMarket = 'US',  // 默认美股
      targetSymbol,
      hotPickMethod,
      lookbackDays 
    } = req.body;
    
    const analysisTime = asOfTime ? new Date(asOfTime) : new Date();
    
    const report = await stockIndividualAgent.analyze({
      asOfTime: analysisTime,
      targetMarket,
      targetSymbol: targetSymbol || null,  // null表示自动选择热门股票
      hotPickMethod,
      lookbackDays
    });
    
    console.log('✅ 股票个体分析完成');
    
    // 保存分析结果到数据库
    try {
      console.log('🔍 开始保存流程，report类型:', typeof report);
      console.log('🔍 report内容预览:', JSON.stringify(report).substring(0, 200));
      
      const storageService = new AnalysisStorageService();
      const prisma = getPrismaClient();
      
      // 获取或创建AI作者
      let author = await prisma.author.findFirst({
        where: { email: 'ai-stock-analyst@financial-insight-jp.com' }
      });
      
      if (!author) {
        author = await prisma.author.create({
          data: {
            name: 'AI 株式アナリスト',
            email: 'ai-stock-analyst@financial-insight-jp.com',
            title: 'AI 株式分析システム',
            verified: true
          }
        });
      }
      
      // 准备保存数据
      // report本身就包含title、content、summary等字段
      if (!report || !report.title) {
        console.log('⚠️ 分析结果无效，跳过保存。report:', !!report, 'title:', !!report?.title);
      } else {
        // 从title中提取symbol（格式：AAPL（アップル）...或NVIDIA(NVDA)...）
        const titleMatch = report.title?.match(/^([A-Z]+)/);
        const symbol = targetSymbol || titleMatch?.[1] || 'UNKNOWN';
        
        // 提取公司名称（可能是日文括号（）或英文括号()）
        let symbolName = 'Unknown Company';
        if (report.title?.includes('（')) {
          symbolName = report.title.split('（')[1]?.split('）')[0] || symbolName;
        } else if (report.title?.includes('(')) {
          symbolName = report.title.split('(')[1]?.split(')')[0] || symbolName;
        }
        
        const storageData = {
          symbol: symbol,
          symbolName: symbolName,
          market: targetMarket,
          title: report.title,
          content: report.content,
          summary: report.summary,
          authorId: author.id,
          aiModel: 'deepseek-chat',
          dataSource: ['EODHD', 'Market Data'],
          language: 'ja'
        };
        
        const savedAnalysis = await storageService.saveStockIndividualAnalysis(storageData);
        console.log(`💾 分析已保存到数据库: ${savedAnalysis.id}`);
        
        await storageService.disconnect();
      }
    } catch (saveError) {
      console.error('⚠️ 保存到数据库失败:', saveError.message);
      // 不影响API响应
    }
    
    res.json({
      success: true,
      data: report,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 股票个体分析失败:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// 获取热门股票候选
app.get('/api/stock-individual/hot-candidates/:market', async (req, res) => {
  try {
    if (!stockIndividualAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const { market } = req.params;
    const { method = 'score' } = req.query;
    
    if (!['US', 'JP', 'HK'].includes(market)) {
      return res.status(400).json({
        success: false,
        error: '不支持的市场，请使用 US、JP 或 HK'
      });
    }

    const hotStock = await stockIndividualAgent.selectHotStock(
      market, 
      new Date(), 
      method
    );
    
    res.json({
      success: true,
      data: { 
        market,
        hotStock,
        method 
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 获取热门股票失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// 获取分析状态
app.get('/api/stock-individual/status', async (req, res) => {
  try {
    if (!stockIndividualAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const status = await stockIndividualAgent.getStatus();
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

// 健康检查智能体
app.get('/api/stock-individual/health-check', async (req, res) => {
  try {
    if (!stockIndividualAgent) {
      return res.status(503).json({
        success: false,
        error: '智能体未初始化'
      });
    }

    const healthCheck = await stockIndividualAgent.healthCheck();
    res.json({
      success: true,
      data: healthCheck,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ 健康检查失败:', error);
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
  if (stockIndividualAgent) {
    await stockIndividualAgent.cleanup();
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 收到SIGINT信号，开始优雅关闭...');
  if (stockIndividualAgent) {
    await stockIndividualAgent.cleanup();
  }
  process.exit(0);
});

// 启动服务器
async function startServer() {
  await initializeAgent();
  
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 股市每日个股分析智能体API服务已启动`);
    console.log(`📡 服务地址: http://localhost:${PORT}`);
    console.log(`🏥 健康检查: http://localhost:${PORT}/health`);
    console.log(`📊 分析接口: http://localhost:${PORT}/api/stock-individual`);
    console.log(`🔥 热门股票: http://localhost:${PORT}/api/stock-individual/hot-candidates/{market}`);
    console.log(`💊 智能体健康检查: http://localhost:${PORT}/api/stock-individual/health-check`);
  });
}

// 启动应用
startServer().catch(error => {
  console.error('❌ 服务启动失败:', error);
  process.exit(1);
});
