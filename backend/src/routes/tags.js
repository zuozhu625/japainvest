import express from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { NotFoundError } from '../middleware/errorHandler.js';
import { Tag } from '../models/Tag.js';

const router = express.Router();

// 获取所有标签
router.get('/', asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, sort = 'name', order = 'asc', search } = req.query;
  
  const tags = await Tag.findMany({
    page: parseInt(page),
    limit: parseInt(limit),
    sort,
    order,
    search
  });
  
  res.json(tags);
}));

// 获取热门标签
router.get('/popular', asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;
  
  const tags = await Tag.getPopular(parseInt(limit));
  
  res.json(tags);
}));

// 搜索标签
router.get('/search', asyncHandler(async (req, res) => {
  const { q, limit = 10 } = req.query;
  
  if (!q) {
    return res.json([]);
  }
  
  const tags = await Tag.search(q, parseInt(limit));
  
  res.json(tags);
}));

// 获取单个标签
router.get('/:id', asyncHandler(async (req, res) => {
  const tag = await Tag.findById(req.params.id);
  
  if (!tag) {
    throw new NotFoundError('标签未找到');
  }
  
  res.json(tag);
}));

// 获取标签的文章
router.get('/:id/articles', asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  
  const tag = await Tag.findById(req.params.id);
  
  if (!tag) {
    throw new NotFoundError('标签未找到');
  }
  
  const articles = await prisma.article.findMany({
    where: {
      tags: {
        some: {
          id: req.params.id
        }
      },
      status: 'published'
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          avatar: true,
          expertise: true
        }
      },
      tags: {
        select: {
          id: true,
          name: true,
          slug: true
        }
      },
      _count: {
        select: {
          analyses: true
        }
      }
    },
    orderBy: {
      publishedAt: 'desc'
    },
    skip: (parseInt(page) - 1) * parseInt(limit),
    take: parseInt(limit)
  });
  
  const total = await prisma.article.count({
    where: {
      tags: {
        some: {
          id: req.params.id
        }
      },
      status: 'published'
    }
  });
  
  res.json({
    articles,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit))
    }
  });
}));

// 创建标签（需要认证）
router.post('/', asyncHandler(async (req, res) => {
  const tag = await Tag.create(req.body);
  res.status(201).json(tag);
}));

// 更新标签（需要认证）
router.put('/:id', asyncHandler(async (req, res) => {
  const tag = await Tag.update(req.params.id, req.body);
  
  if (!tag) {
    throw new NotFoundError('标签未找到');
  }
  
  res.json(tag);
}));

// 删除标签（需要认证）
router.delete('/:id', asyncHandler(async (req, res) => {
  const deleted = await Tag.delete(req.params.id);
  
  if (!deleted) {
    throw new NotFoundError('标签未找到');
  }
  
  res.status(204).send();
}));

export default router;