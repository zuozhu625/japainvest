import { AnalysisModel } from '../models/Analysis.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError, ValidationError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// 获取分析报告列表
export const getAnalyses = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    type,
    symbol,
    recommendation,
    status,
    featured,
    authorId,
    sortBy,
    sortOrder,
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    type,
    symbol,
    recommendation,
    status,
    featured: featured === 'true' ? true : featured === 'false' ? false : undefined,
    authorId,
    sortBy,
    sortOrder,
  };

  const result = await AnalysisModel.findMany(options);

  res.json({
    success: true,
    data: result.analyses,
    pagination: result.pagination,
  });
});

// 获取单个分析报告
export const getAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const analysis = await AnalysisModel.findById(id);

  if (!analysis) {
    throw new AppError('Analysis not found', 404);
  }

  res.json({
    success: true,
    data: analysis,
  });
});

// 创建分析报告
export const createAnalysis = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    summary,
    type,
    symbol,
    symbolName,
    recommendation,
    priceTarget,
    currentPrice,
    targetDate,
    confidence,
    riskLevel,
    aiModel,
    analysisData,
    dataSource = [],
    marketCap,
    volume24h,
    priceChange24h,
    technicalIndicators,
    authorId,
    status = 'active',
    featured = false,
    publishedAt,
  } = req.body;

  // 验证必填字段
  if (!title || !content || !type || !symbol) {
    throw new ValidationError('Title, content, type, and symbol are required');
  }

  const analysisData_obj = {
    title,
    content,
    summary,
    type,
    symbol,
    symbolName,
    recommendation,
    priceTarget,
    currentPrice,
    targetDate: targetDate ? new Date(targetDate) : null,
    confidence,
    riskLevel,
    aiModel,
    analysisData,
    dataSource,
    marketCap,
    volume24h,
    priceChange24h,
    technicalIndicators,
    authorId,
    status,
    featured,
    publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
  };

  const analysis = await AnalysisModel.create(analysisData_obj);

  logger.info(`Analysis created: ${analysis.id} by user: ${req.user?.id || 'system'}`);

  res.status(201).json({
    success: true,
    data: analysis,
  });
});

// 更新分析报告
export const updateAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // 处理日期字段
  if (updateData.targetDate) {
    updateData.targetDate = new Date(updateData.targetDate);
  }
  if (updateData.publishedAt) {
    updateData.publishedAt = new Date(updateData.publishedAt);
  }

  const analysis = await AnalysisModel.update(id, updateData);

  if (!analysis) {
    throw new AppError('Analysis not found', 404);
  }

  logger.info(`Analysis updated: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: analysis,
  });
});

// 删除分析报告
export const deleteAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const success = await AnalysisModel.delete(id);

  if (!success) {
    throw new AppError('Analysis not found', 404);
  }

  logger.info(`Analysis deleted: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    message: 'Analysis deleted successfully',
  });
});

// 根据符号获取分析报告
export const getAnalysesBySymbol = asyncHandler(async (req, res) => {
  const { symbol } = req.params;
  const {
    limit = 10,
    type,
    recommendation,
    status,
  } = req.query;

  const options = {
    limit: Math.min(parseInt(limit), 50),
    type,
    recommendation,
    status,
  };

  const analyses = await AnalysisModel.findBySymbol(symbol, options);

  res.json({
    success: true,
    data: analyses,
    symbol,
  });
});

// 获取热门分析
export const getPopularAnalyses = asyncHandler(async (req, res) => {
  const { limit = 10, type } = req.query;

  const analyses = await AnalysisModel.getPopular(
    Math.min(parseInt(limit), 50),
    type
  );

  res.json({
    success: true,
    data: analyses,
  });
});

// 获取最新分析
export const getLatestAnalyses = asyncHandler(async (req, res) => {
  const { limit = 10, type } = req.query;

  const analyses = await AnalysisModel.getLatest(
    Math.min(parseInt(limit), 50),
    type
  );

  res.json({
    success: true,
    data: analyses,
  });
});

// 获取推荐统计
export const getRecommendationStats = asyncHandler(async (req, res) => {
  const { type, days } = req.query;

  const options = {
    type,
    days: days ? parseInt(days) : undefined,
  };

  const stats = await AnalysisModel.getRecommendationStats(options);

  res.json({
    success: true,
    data: stats,
  });
});

// 获取符号统计
export const getSymbolStats = asyncHandler(async (req, res) => {
  const { limit = 20 } = req.query;

  const stats = await AnalysisModel.getSymbolStats(
    Math.min(parseInt(limit), 50)
  );

  res.json({
    success: true,
    data: stats,
  });
});

// 搜索分析报告
export const searchAnalyses = asyncHandler(async (req, res) => {
  const {
    q: query,
    limit = 10,
    type,
    recommendation,
  } = req.query;

  if (!query) {
    throw new ValidationError('Search query is required');
  }

  const options = {
    limit: Math.min(parseInt(limit), 50),
    type,
    recommendation,
  };

  const analyses = await AnalysisModel.search(query, options);

  res.json({
    success: true,
    data: analyses,
    query,
  });
});

// 获取AI分析统计
export const getAIStats = asyncHandler(async (req, res) => {
  const stats = await AnalysisModel.getAIStats();

  res.json({
    success: true,
    data: stats,
  });
});

// 获取性能分析
export const getPerformanceAnalysis = asyncHandler(async (req, res) => {
  const { symbol } = req.params;
  const { days = 90 } = req.query;

  const analysis = await AnalysisModel.getPerformanceAnalysis(
    symbol,
    parseInt(days)
  );

  res.json({
    success: true,
    data: analysis,
  });
});

// 增加分析浏览量
export const incrementViewCount = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await AnalysisModel.incrementViewCount(id);

  res.json({
    success: true,
    message: 'View count incremented',
  });
});

// 批量操作分析报告
export const bulkUpdateAnalyses = asyncHandler(async (req, res) => {
  const { ids, action, data } = req.body;

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('Analysis IDs are required');
  }

  if (!action) {
    throw new ValidationError('Action is required');
  }

  const results = [];

  for (const id of ids) {
    try {
      let result;
      
      switch (action) {
        case 'activate':
          result = await AnalysisModel.update(id, { status: 'active' });
          break;
        case 'archive':
          result = await AnalysisModel.update(id, { status: 'archived' });
          break;
        case 'feature':
          result = await AnalysisModel.update(id, { featured: true });
          break;
        case 'unfeature':
          result = await AnalysisModel.update(id, { featured: false });
          break;
        case 'update':
          result = await AnalysisModel.update(id, data);
          break;
        case 'delete':
          result = await AnalysisModel.delete(id);
          break;
        default:
          throw new ValidationError(`Unknown action: ${action}`);
      }
      
      results.push({ id, success: true, data: result });
    } catch (error) {
      results.push({ id, success: false, error: error.message });
    }
  }

  logger.info(`Bulk ${action} operation completed for ${ids.length} analyses by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: results,
  });
});

// 获取分析趋势
export const getAnalysisTrends = asyncHandler(async (req, res) => {
  const {
    symbol,
    type,
    days = 30,
  } = req.query;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));

  const { getPrismaClient } = await import('../config/database.js');
  const prisma = getPrismaClient();

  const where = {
    status: 'active',
    publishedAt: {
      gte: startDate,
    },
  };

  if (symbol) where.symbol = symbol;
  if (type) where.type = type;

  // 按日期分组统计
  const trends = await prisma.analysis.groupBy({
    by: ['publishedAt'],
    where,
    _count: {
      id: true,
    },
    orderBy: {
      publishedAt: 'asc',
    },
  });

  // 按推荐类型分组统计
  const recommendationTrends = await prisma.analysis.groupBy({
    by: ['recommendation', 'publishedAt'],
    where: {
      ...where,
      recommendation: { not: null },
    },
    _count: {
      recommendation: true,
    },
    orderBy: {
      publishedAt: 'asc',
    },
  });

  res.json({
    success: true,
    data: {
      dailyTrends: trends,
      recommendationTrends,
      period: `${days} days`,
      symbol,
      type,
    },
  });
});