import { AuthorModel } from '../models/Author.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError, ValidationError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// 获取作者列表
export const getAuthors = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    verified,
    search,
    sortBy,
    sortOrder,
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    verified: verified === 'true' ? true : verified === 'false' ? false : undefined,
    search,
    sortBy,
    sortOrder,
  };

  const result = await AuthorModel.findMany(options);

  res.json({
    success: true,
    data: result.authors,
    pagination: result.pagination,
  });
});

// 获取单个作者
export const getAuthor = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const author = await AuthorModel.findById(id);

  if (!author) {
    throw new AppError('Author not found', 404);
  }

  res.json({
    success: true,
    data: author,
  });
});

// 创建作者
export const createAuthor = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    bio,
    avatar,
    title,
    company,
    expertise = [],
    socialLinks,
    verified = false,
  } = req.body;

  // 验证必填字段
  if (!name || !email) {
    throw new ValidationError('Name and email are required');
  }

  // 检查邮箱是否已存在
  const existingAuthor = await AuthorModel.findByEmail(email);
  if (existingAuthor) {
    throw new ValidationError('Email already exists');
  }

  const authorData = {
    name,
    email,
    bio,
    avatar,
    title,
    company,
    expertise,
    socialLinks,
    verified,
  };

  const author = await AuthorModel.create(authorData);

  logger.info(`Author created: ${author.id} by user: ${req.user?.id || 'system'}`);

  res.status(201).json({
    success: true,
    data: author,
  });
});

// 更新作者
export const updateAuthor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // 如果更新邮箱，检查是否已存在
  if (updateData.email) {
    const existingAuthor = await AuthorModel.findByEmail(updateData.email);
    if (existingAuthor && existingAuthor.id !== id) {
      throw new ValidationError('Email already exists');
    }
  }

  const author = await AuthorModel.update(id, updateData);

  if (!author) {
    throw new AppError('Author not found', 404);
  }

  logger.info(`Author updated: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: author,
  });
});

// 删除作者
export const deleteAuthor = asyncHandler(async (req, res) => {
  const { id } = req.params;

  try {
    const success = await AuthorModel.delete(id);

    if (!success) {
      throw new AppError('Author not found', 404);
    }

    logger.info(`Author deleted: ${id} by user: ${req.user?.id || 'system'}`);

    res.json({
      success: true,
      message: 'Author deleted successfully',
    });
  } catch (error) {
    if (error.message.includes('Cannot delete author with existing articles')) {
      throw new AppError('Cannot delete author with existing articles', 400);
    }
    throw error;
  }
});

// 获取认证专家
export const getVerifiedExperts = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;

  const experts = await AuthorModel.getVerifiedExperts(
    Math.min(parseInt(limit), 50)
  );

  res.json({
    success: true,
    data: experts,
  });
});

// 获取作者统计信息
export const getAuthorStats = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const stats = await AuthorModel.getStats(id);

  res.json({
    success: true,
    data: stats,
  });
});

// 获取专业领域分布
export const getExpertiseDistribution = asyncHandler(async (req, res) => {
  const distribution = await AuthorModel.getExpertiseDistribution();

  res.json({
    success: true,
    data: distribution,
  });
});

// 搜索作者
export const searchAuthors = asyncHandler(async (req, res) => {
  const {
    q: query,
    limit = 10,
    verified,
  } = req.query;

  if (!query) {
    throw new ValidationError('Search query is required');
  }

  const options = {
    limit: Math.min(parseInt(limit), 50),
    verified: verified === 'true' ? true : verified === 'false' ? false : undefined,
  };

  const authors = await AuthorModel.search(query, options);

  res.json({
    success: true,
    data: authors,
    query,
  });
});

// 验证/取消验证作者
export const verifyAuthor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { verified = true } = req.body;

  const author = await AuthorModel.verify(id, verified);

  if (!author) {
    throw new AppError('Author not found', 404);
  }

  logger.info(`Author ${verified ? 'verified' : 'unverified'}: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: author,
    message: `Author ${verified ? 'verified' : 'unverified'} successfully`,
  });
});

// 获取作者的文章列表
export const getAuthorArticles = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    page = 1,
    limit = 10,
    status = 'published',
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  // 验证作者是否存在
  const author = await AuthorModel.findById(id);
  if (!author) {
    throw new AppError('Author not found', 404);
  }

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    authorId: id,
    status,
    sortBy,
    sortOrder,
  };

  // 这里需要导入ArticleModel，但为了避免循环依赖，我们直接使用数据库查询
  const { getPrismaClient } = await import('../config/database.js');
  const prisma = getPrismaClient();

  const skip = (options.page - 1) * options.limit;
  const where = { 
    authorId: id,
    status: options.status,
  };

  const [articles, total] = await Promise.all([
    prisma.article.findMany({
      where,
      skip,
      take: options.limit,
      orderBy: { [options.sortBy]: options.sortOrder },
      include: {
        tags: true,
      },
    }),
    prisma.article.count({ where }),
  ]);

  res.json({
    success: true,
    data: {
      author: {
        id: author.id,
        name: author.name,
        avatar: author.avatar,
        title: author.title,
        verified: author.verified,
      },
      articles,
    },
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      pages: Math.ceil(total / options.limit),
    },
  });
});

// 批量操作作者
export const bulkUpdateAuthors = asyncHandler(async (req, res) => {
  const { ids, action, data } = req.body;

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('Author IDs are required');
  }

  if (!action) {
    throw new ValidationError('Action is required');
  }

  const results = [];

  for (const id of ids) {
    try {
      let result;
      
      switch (action) {
        case 'verify':
          result = await AuthorModel.verify(id, true);
          break;
        case 'unverify':
          result = await AuthorModel.verify(id, false);
          break;
        case 'update':
          result = await AuthorModel.update(id, data);
          break;
        case 'delete':
          result = await AuthorModel.delete(id);
          break;
        default:
          throw new ValidationError(`Unknown action: ${action}`);
      }
      
      results.push({ id, success: true, data: result });
    } catch (error) {
      results.push({ id, success: false, error: error.message });
    }
  }

  logger.info(`Bulk ${action} operation completed for ${ids.length} authors by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: results,
  });
});