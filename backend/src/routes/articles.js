import express from 'express';
import {
  getArticles,
  getArticle,
  createArticle,
  updateArticle,
  deleteArticle,
  getPopularArticles,
  getFeaturedArticles,
  searchArticles,
  incrementViewCount,
  getArticleStats,
  bulkUpdateArticles,
} from '../controllers/articleController.js';

const router = express.Router();

// 公开路由
router.get('/', getArticles);
router.get('/popular', getPopularArticles);
router.get('/featured', getFeaturedArticles);
router.get('/search', searchArticles);
router.get('/:id', getArticle);
router.post('/:id/view', incrementViewCount);
router.get('/:id/stats', getArticleStats);

// 管理路由（需要认证）
router.post('/', createArticle);
router.put('/:id', updateArticle);
router.delete('/:id', deleteArticle);
router.post('/bulk', bulkUpdateArticles);

export default router;