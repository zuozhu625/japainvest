import express from 'express';
import {
  getCryptoAnalysisList,
  getCryptoAnalysis,
  createCryptoAnalysis,
  updateCryptoAnalysis,
  deleteCryptoAnalysis,
  getCryptoAnalysisBySymbol,
  getCryptoAnalysisStats,
  getCryptoAnalysisPerformance,
  getCryptoAnalysisAccuracy,
} from '../controllers/cryptoAnalysisController.js';

const router = express.Router();

// 公开路由 - 获取数字货币分析
router.get('/', getCryptoAnalysisList);                    // 获取数字货币分析列表
router.get('/stats', getCryptoAnalysisStats);              // 获取数字货币分析统计
router.get('/performance', getCryptoAnalysisPerformance);  // 获取分析师表现
router.get('/accuracy', getCryptoAnalysisAccuracy);        // 获取预测准确率
router.get('/symbol/:symbol', getCryptoAnalysisBySymbol);  // 根据交易符号获取分析
router.get('/:id', getCryptoAnalysis);                     // 获取单篇数字货币分析

// 管理路由 - 创建和管理数字货币分析（需要认证）
router.post('/', createCryptoAnalysis);                    // 创建数字货币分析
router.put('/:id', updateCryptoAnalysis);                 // 更新数字货币分析
router.delete('/:id', deleteCryptoAnalysis);              // 删除数字货币分析

export default router;
