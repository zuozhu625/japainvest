import express from 'express';
import {
  getCryptoNews,
  getCryptoArticle,
  createCryptoNews,
  updateCryptoNews,
  deleteCryptoNews,
  getCryptoMarketData,
  getCryptoAnalysis,
  getCryptoPopular,
  searchCryptoNews,
  getCryptoBySymbol,
} from '../controllers/cryptoController.js';

const router = express.Router();

// 公开路由 - 获取数字货币相关内容
router.get('/news', getCryptoNews);                    // 获取数字货币新闻列表
router.get('/news/popular', getCryptoPopular);         // 获取热门数字货币新闻
router.get('/news/search', searchCryptoNews);          // 搜索数字货币新闻
router.get('/news/:id', getCryptoArticle);             // 获取单篇数字货币新闻
router.get('/market/:symbol', getCryptoMarketData);    // 获取特定币种市场数据
router.get('/analysis/:symbol?', getCryptoAnalysis);   // 获取数字货币分析
router.get('/symbols/:symbol', getCryptoBySymbol);     // 根据交易符号获取相关内容

// 管理路由 - 创建和管理数字货币内容（需要认证）
router.post('/news', createCryptoNews);                // 创建数字货币新闻
router.put('/news/:id', updateCryptoNews);             // 更新数字货币新闻
router.delete('/news/:id', deleteCryptoNews);          // 删除数字货币新闻

export default router;
