import express from 'express';
import {
  getAuthors,
  getAuthor,
  createAuthor,
  updateAuthor,
  deleteAuthor,
  getVerifiedExperts,
  getAuthorStats,
  getExpertiseDistribution,
  searchAuthors,
  verifyAuthor,
  getAuthorArticles,
  bulkUpdateAuthors,
} from '../controllers/authorController.js';

const router = express.Router();

// 公开路由
router.get('/', getAuthors);
router.get('/experts', getVerifiedExperts);
router.get('/expertise', getExpertiseDistribution);
router.get('/search', searchAuthors);
router.get('/:id', getAuthor);
router.get('/:id/stats', getAuthorStats);
router.get('/:id/articles', getAuthorArticles);

// 管理路由（需要认证）
router.post('/', createAuthor);
router.put('/:id', updateAuthor);
router.delete('/:id', deleteAuthor);
router.post('/:id/verify', verifyAuthor);
router.post('/bulk', bulkUpdateAuthors);

export default router;