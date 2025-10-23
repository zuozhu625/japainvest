import { ArticleModel } from '../models/Article.js';
import { TagModel } from '../models/Tag.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError, ValidationError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// 获取文章列表
export const getArticles = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 100,
    category,
    status,
    featured,
    authorId,
    search,
    sortBy,
    sortOrder,
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 200), // 限制最大200条
    category,
    status,
    featured: featured === 'true' ? true : featured === 'false' ? false : undefined,
    authorId,
    search,
    sortBy,
    sortOrder,
  };

  const result = await ArticleModel.findMany(options);

  res.json({
    success: true,
    data: result.articles,
    pagination: result.pagination,
  });
});

// 获取单篇文章
export const getArticle = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  let article;
  
  // 判断是ID还是slug - UUID格式包含连字符，所以先尝试按ID查找
  try {
    article = await ArticleModel.findById(id);
  } catch (error) {
    // 如果按ID查找失败，尝试按slug查找
    article = await ArticleModel.findBySlug(id);
  }

  if (!article) {
    throw new AppError('Article not found', 404);
  }

  // 获取相关文章
  const relatedArticles = await ArticleModel.getRelated(article.id);

  res.json({
    success: true,
    data: {
      ...article,
      relatedArticles,
    },
  });
});

// 创建文章
export const createArticle = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    summary,
    slug,
    category,
    subcategory,
    language = 'ja',
    status = 'draft',
    featured = false,
    metaTitle,
    metaDescription,
    keywords = [],
    imageUrl,
    imageAlt,
    marketTrend,
    priceTarget,
    riskLevel,
    authorId,
    tagNames = [],
    publishedAt,
  } = req.body;

  // 验证必填字段
  if (!title || !content || !authorId) {
    throw new ValidationError('Title, content, and authorId are required');
  }

  // 处理标签
  let tags = [];
  if (tagNames.length > 0) {
    tags = await TagModel.findOrCreateMany(tagNames);
  }

  const articleData = {
    title,
    content,
    summary,
    slug,
    category,
    subcategory,
    language,
    status,
    featured,
    metaTitle,
    metaDescription,
    keywords,
    imageUrl,
    imageAlt,
    marketTrend,
    priceTarget,
    riskLevel,
    authorId,
    publishedAt: publishedAt ? new Date(publishedAt) : (status === 'published' ? new Date() : null),
    tags: {
      connect: tags.map(tag => ({ id: tag.id })),
    },
  };

  const article = await ArticleModel.create(articleData);

  // 更新标签文章数量
  for (const tag of tags) {
    await TagModel.updateArticleCount(tag.id);
  }

  logger.info(`Article created by user: ${req.user?.id || 'system'}`);

  res.status(201).json({
    success: true,
    data: article,
  });
});

// 更新文章
export const updateArticle = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // 处理标签更新
  if (updateData.tagNames) {
    const tags = await TagModel.findOrCreateMany(updateData.tagNames);
    updateData.tags = {
      set: tags.map(tag => ({ id: tag.id })),
    };
    delete updateData.tagNames;
  }

  // 处理发布时间
  if (updateData.publishedAt) {
    updateData.publishedAt = new Date(updateData.publishedAt);
  } else if (updateData.status === 'published' && !updateData.publishedAt) {
    updateData.publishedAt = new Date();
  }

  const article = await ArticleModel.update(id, updateData);

  if (!article) {
    throw new AppError('Article not found', 404);
  }

  logger.info(`Article updated: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: article,
  });
});

// 删除文章
export const deleteArticle = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const success = await ArticleModel.delete(id);

  if (!success) {
    throw new AppError('Article not found', 404);
  }

  logger.info(`Article deleted: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    message: 'Article deleted successfully',
  });
});

// 获取热门文章
export const getPopularArticles = asyncHandler(async (req, res) => {
  const { limit = 10, category } = req.query;

  const articles = await ArticleModel.getPopular(
    Math.min(parseInt(limit), 50),
    category
  );

  res.json({
    success: true,
    data: articles,
  });
});

// 获取特色文章
export const getFeaturedArticles = asyncHandler(async (req, res) => {
  const { limit = 10, category } = req.query;

  const options = {
    page: 1,
    limit: Math.min(parseInt(limit), 50),
    category,
    featured: true,
    status: 'published',
    sortBy: 'publishedAt',
    sortOrder: 'desc',
  };

  const result = await ArticleModel.findMany(options);

  res.json({
    success: true,
    data: result.articles,
  });
});

// 搜索文章
export const searchArticles = asyncHandler(async (req, res) => {
  const {
    q: search,
    page = 1,
    limit = 10,
    category,
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  if (!search) {
    throw new ValidationError('Search query is required');
  }

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    category,
    search,
    status: 'published',
    sortBy,
    sortOrder,
  };

  const result = await ArticleModel.findMany(options);

  res.json({
    success: true,
    data: result.articles,
    pagination: result.pagination,
    query: search,
  });
});

// 增加文章浏览量
export const incrementViewCount = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await ArticleModel.incrementViewCount(id);

  res.json({
    success: true,
    message: 'View count incremented',
  });
});

// 获取文章统计信息
export const getArticleStats = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const article = await ArticleModel.findById(id);
  
  if (!article) {
    throw new AppError('Article not found', 404);
  }

  const relatedArticles = await ArticleModel.getRelated(id);

  res.json({
    success: true,
    data: {
      id: article.id,
      title: article.title,
      viewCount: article.viewCount,
      publishedAt: article.publishedAt,
      readingTime: article.readingTime,
      relatedCount: relatedArticles.length,
      category: article.category,
      tags: article.tags,
    },
  });
});

// 批量操作文章
export const bulkUpdateArticles = asyncHandler(async (req, res) => {
  const { ids, action, data } = req.body;

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('Article IDs are required');
  }

  if (!action) {
    throw new ValidationError('Action is required');
  }

  const results = [];

  for (const id of ids) {
    try {
      let result;
      
      switch (action) {
        case 'publish':
          result = await ArticleModel.update(id, {
            status: 'published',
            publishedAt: new Date(),
          });
          break;
        case 'unpublish':
          result = await ArticleModel.update(id, {
            status: 'draft',
          });
          break;
        case 'feature':
          result = await ArticleModel.update(id, {
            featured: true,
          });
          break;
        case 'unfeature':
          result = await ArticleModel.update(id, {
            featured: false,
          });
          break;
        case 'update':
          result = await ArticleModel.update(id, data);
          break;
        case 'delete':
          result = await ArticleModel.delete(id);
          break;
        default:
          throw new ValidationError(`Unknown action: ${action}`);
      }
      
      results.push({ id, success: true, data: result });
    } catch (error) {
      results.push({ id, success: false, error: error.message });
    }
  }

  logger.info(`Bulk ${action} operation completed for ${ids.length} articles by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: results,
  });
});