import express from 'express';
import { ExpertInsightService } from '../services/expertInsightService.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// 创建专家解读服务实例
const expertInsightService = new ExpertInsightService();

// 初始化服务
expertInsightService.initialize().catch(error => {
  logger.error('专家解读服务初始化失败:', error);
});

// 生成美股专家解读
router.post('/generate/us-stock', asyncHandler(async (req, res) => {
  const insight = await expertInsightService.generateUSStockInsight();
  
  res.json({
    success: true,
    message: '美股专家解读生成成功',
    data: insight
  });
}));

// 生成日股专家解读
router.post('/generate/jp-stock', asyncHandler(async (req, res) => {
  const insight = await expertInsightService.generateJPStockInsight();
  
  res.json({
    success: true,
    message: '日股专家解读生成成功',
    data: insight
  });
}));

// 生成港股专家解读
router.post('/generate/hk-stock', asyncHandler(async (req, res) => {
  const insight = await expertInsightService.generateHKStockInsight();
  
  res.json({
    success: true,
    message: '港股专家解读生成成功',
    data: insight
  });
}));

// 生成数字货币专家解读
router.post('/generate/crypto', asyncHandler(async (req, res) => {
  const insight = await expertInsightService.generateCryptoInsight();
  
  res.json({
    success: true,
    message: '数字货币专家解读生成成功',
    data: insight
  });
}));

// 生成数字货币个体分析
router.post('/generate/crypto-individual', asyncHandler(async (req, res) => {
  const { targetSymbol } = req.body;
  const insight = await expertInsightService.generateCryptoIndividualAnalysis(targetSymbol);
  
  res.json({
    success: true,
    message: '数字货币个体分析生成成功',
    data: insight
  });
}));

// 生成股票个体分析
router.post('/generate/stock-individual', asyncHandler(async (req, res) => {
  const { targetMarket = 'US', targetSymbol } = req.body;
  const insight = await expertInsightService.generateStockIndividualAnalysis(targetMarket, targetSymbol);
  
  res.json({
    success: true,
    message: `${targetMarket}股票个体分析生成成功`,
    data: insight
  });
}));

// 检查智能体服务状态
router.get('/agents/status/:agentType', asyncHandler(async (req, res) => {
  const { agentType } = req.params;
  
  if (!['cryptoIndividual', 'stockIndividual'].includes(agentType)) {
    throw new AppError('不支持的智能体类型', 400);
  }
  
  const status = await expertInsightService.checkAgentStatus(agentType);
  
  res.json({
    success: true,
    data: status
  });
}));

// 生成所有类型的每日专家解读
router.post('/generate/daily', asyncHandler(async (req, res) => {
  const results = await expertInsightService.generateDailyInsights();
  
  res.json({
    success: true,
    message: '每日专家解读生成完成',
    data: results
  });
}));

// 获取专家解读服务状态
router.get('/status', asyncHandler(async (req, res) => {
  // 检查个体分析智能体状态
  const cryptoIndividualStatus = await expertInsightService.checkAgentStatus('cryptoIndividual');
  const stockIndividualStatus = await expertInsightService.checkAgentStatus('stockIndividual');
  
  res.json({
    success: true,
    data: {
      service: 'expert-insights',
      status: 'running',
      timestamp: new Date().toISOString(),
      agents: {
        usStock: 'available',
        jpStock: 'available', 
        hkStock: 'available',
        crypto: 'available',
        cryptoIndividual: cryptoIndividualStatus.status,
        stockIndividual: stockIndividualStatus.status
      },
      endpoints: {
        cryptoIndividual: 'http://localhost:8099',
        stockIndividual: 'http://localhost:8100'
      }
    }
  });
}));

export default router;
