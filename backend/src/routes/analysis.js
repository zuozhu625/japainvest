import express from 'express';
import {
  getAnalyses,
  getAnalysis,
  createAnalysis,
  updateAnalysis,
  deleteAnalysis,
  getAnalysesBySymbol,
  getPopularAnalyses,
  getLatestAnalyses,
  getRecommendationStats,
  getSymbolStats,
  searchAnalyses,
  getAIStats,
  getPerformanceAnalysis,
  incrementViewCount,
  bulkUpdateAnalyses,
  getAnalysisTrends,
} from '../controllers/analysisController.js';

const router = express.Router();

// 公开路由
router.get('/', getAnalyses);
router.get('/popular', getPopularAnalyses);
router.get('/latest', getLatestAnalyses);
router.get('/stats/recommendations', getRecommendationStats);
router.get('/stats/symbols', getSymbolStats);
router.get('/stats/ai', getAIStats);
router.get('/stats/trends', getAnalysisTrends);
router.get('/search', searchAnalyses);
router.get('/symbol/:symbol', getAnalysesBySymbol);
router.get('/performance/:symbol', getPerformanceAnalysis);
router.get('/:id', getAnalysis);
router.post('/:id/view', incrementViewCount);

// 管理路由（需要认证）
router.post('/', createAnalysis);
router.put('/:id', updateAnalysis);
router.delete('/:id', deleteAnalysis);
router.post('/bulk', bulkUpdateAnalyses);

export default router;