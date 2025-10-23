import express from 'express';
import {
  getStockNews,
  getStockArticle,
  createStockNews,
  updateStockNews,
  deleteStockNews,
  getStockMarketData,
  getStockAnalysis,
  getStockPopular,
  searchStockNews,
  getStockBySymbol,
  getStockBySector,
} from '../controllers/stockController.js';

const router = express.Router();

// 公开路由 - 获取股票相关内容
router.get('/news', getStockNews);                     // 获取股票新闻列表
router.get('/news/popular', getStockPopular);         // 获取热门股票新闻
router.get('/news/search', searchStockNews);           // 搜索股票新闻
router.get('/news/:id', getStockArticle);             // 获取单篇股票新闻
router.get('/market/:symbol', getStockMarketData);     // 获取特定股票市场数据
router.get('/analysis/:symbol?', getStockAnalysis);    // 获取股票分析
router.get('/symbols/:symbol', getStockBySymbol);      // 根据股票代码获取相关内容
router.get('/sectors/:sector', getStockBySector);      // 根据行业获取相关内容

// 管理路由 - 创建和管理股票内容（需要认证）
router.post('/news', createStockNews);                 // 创建股票新闻
router.put('/news/:id', updateStockNews);              // 更新股票新闻
router.delete('/news/:id', deleteStockNews);           // 删除股票新闻

export default router;
