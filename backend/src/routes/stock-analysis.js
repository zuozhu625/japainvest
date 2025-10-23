import express from 'express';
import {
  getStockAnalysisList,
  getStockAnalysis,
  createStockAnalysis,
  updateStockAnalysis,
  deleteStockAnalysis,
  getStockAnalysisBySymbol,
  getStockAnalysisBySector,
  getStockAnalysisStats,
  getStockAnalysisPerformance,
  getStockAnalysisAccuracy,
} from '../controllers/stockAnalysisController.js';

const router = express.Router();

// 公开路由 - 获取股票分析
router.get('/', getStockAnalysisList);                     // 获取股票分析列表
router.get('/stats', getStockAnalysisStats);               // 获取股票分析统计
router.get('/performance', getStockAnalysisPerformance);   // 获取分析师表现
router.get('/accuracy', getStockAnalysisAccuracy);         // 获取预测准确率
router.get('/symbol/:symbol', getStockAnalysisBySymbol);   // 根据股票代码获取分析
router.get('/sector/:sector', getStockAnalysisBySector);   // 根据行业获取分析
router.get('/:id', getStockAnalysis);                      // 获取单篇股票分析

// 管理路由 - 创建和管理股票分析（需要认证）
router.post('/', createStockAnalysis);                     // 创建股票分析
router.put('/:id', updateStockAnalysis);                   // 更新股票分析
router.delete('/:id', deleteStockAnalysis);                // 删除股票分析

export default router;
