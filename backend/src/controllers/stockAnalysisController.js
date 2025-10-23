import { AnalysisModel } from '../models/Analysis.js';
import { MarketDataModel } from '../models/MarketData.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError, ValidationError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// 获取股票分析列表
export const getStockAnalysisList = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    symbol,
    sector,
    recommendation,
    authorId,
    featured,
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    type: 'stock-analysis', // 固定为股票分析
    symbol,
    sector,
    recommendation,
    authorId,
    featured: featured === 'true' ? true : featured === 'false' ? false : undefined,
    sortBy,
    sortOrder,
  };

  const result = await AnalysisModel.findMany(options);

  res.json({
    success: true,
    data: result.analyses,
    pagination: result.pagination,
    type: 'stock-analysis',
  });
});

// 获取单篇股票分析
export const getStockAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const analysis = await AnalysisModel.findById(id);

  if (!analysis || analysis.type !== 'stock-analysis') {
    throw new AppError('Stock analysis not found', 404);
  }

  // 获取相关分析
  const relatedAnalyses = await AnalysisModel.getRelated(id, 'stock-analysis');

  // 增加浏览量
  await AnalysisModel.incrementViewCount(id);

  res.json({
    success: true,
    data: {
      ...analysis,
      relatedAnalyses,
    },
    type: 'stock-analysis',
  });
});

// 创建股票分析
export const createStockAnalysis = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    summary,
    symbol,
    symbolName,
    sector,
    companyName,
    recommendation,
    priceTarget,
    currentPrice,
    targetDate,
    confidence,
    riskLevel,
    authorId,
    technicalIndicators,
    aiModel,
    dataSource = [],
    featured = false,
    status = 'active',
  } = req.body;

  // 验证必填字段
  if (!title || !content || !symbol || !authorId) {
    throw new ValidationError('Title, content, symbol, and authorId are required');
  }

  // 验证股票代码格式（日本股票：4位数字，美国股票：字母）
  const isJapaneseStock = /^\d{4}$/.test(symbol);
  const isUSStock = /^[A-Z]{1,5}$/.test(symbol);
  
  if (!isJapaneseStock && !isUSStock) {
    throw new ValidationError('Invalid stock symbol format');
  }

  // 获取当前市场价格
  const marketData = await MarketDataModel.findBySymbol(symbol, 'stock');
  const actualCurrentPrice = currentPrice || (marketData ? marketData.price : null);

  const analysisData = {
    title,
    content,
    summary,
    type: 'stock-analysis', // 固定类型
    symbol: symbol.toUpperCase(),
    symbolName: symbolName || symbol.toUpperCase(),
    sector,
    companyName,
    recommendation,
    priceTarget,
    currentPrice: actualCurrentPrice,
    targetDate: targetDate ? new Date(targetDate) : null,
    confidence,
    riskLevel,
    authorId,
    technicalIndicators,
    aiModel,
    dataSource,
    status,
    featured,
    marketCap: marketData ? marketData.marketCap : null,
    volume24h: marketData ? marketData.volume24h : null,
    priceChange24h: marketData ? marketData.changePercent : null,
  };

  const analysis = await AnalysisModel.create(analysisData);

  logger.info(`Stock analysis created: ${analysis.id} by user: ${req.user?.id || 'system'}`);

  res.status(201).json({
    success: true,
    data: analysis,
    type: 'stock-analysis',
  });
});

// 更新股票分析
export const updateStockAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // 确保类型不变
  updateData.type = 'stock-analysis';

  const analysis = await AnalysisModel.update(id, updateData);

  if (!analysis || analysis.type !== 'stock-analysis') {
    throw new AppError('Stock analysis not found', 404);
  }

  logger.info(`Stock analysis updated: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: analysis,
    type: 'stock-analysis',
  });
});

// 删除股票分析
export const deleteStockAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const analysis = await AnalysisModel.findById(id);
  if (!analysis || analysis.type !== 'stock-analysis') {
    throw new AppError('Stock analysis not found', 404);
  }

  const success = await AnalysisModel.delete(id);

  if (!success) {
    throw new AppError('Failed to delete stock analysis', 500);
  }

  logger.info(`Stock analysis deleted: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    message: 'Stock analysis deleted successfully',
    type: 'stock-analysis',
  });
});

// 根据股票代码获取分析
export const getStockAnalysisBySymbol = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const options = {
    type: 'stock-analysis',
    symbol: symbol.toUpperCase(),
    status: 'active',
    sortBy: 'publishedAt',
    sortOrder: 'desc',
    limit: 10,
  };

  const [analyses, marketData] = await Promise.all([
    AnalysisModel.findMany(options),
    MarketDataModel.findBySymbol(symbol, 'stock'),
  ]);

  res.json({
    success: true,
    data: {
      symbol: symbol.toUpperCase(),
      type: 'stock',
      analyses: analyses.analyses,
      marketData,
    },
  });
});

// 根据行业获取分析
export const getStockAnalysisBySector = asyncHandler(async (req, res) => {
  const { sector } = req.params;
  const { limit = 20 } = req.query;

  const options = {
    type: 'stock-analysis',
    sector,
    status: 'active',
    sortBy: 'publishedAt',
    sortOrder: 'desc',
    limit: parseInt(limit),
  };

  const analyses = await AnalysisModel.findMany(options);

  res.json({
    success: true,
    data: {
      sector,
      type: 'stock',
      analyses: analyses.analyses,
    },
  });
});

// 获取股票分析统计
export const getStockAnalysisStats = asyncHandler(async (req, res) => {
  const { symbol, sector, period = '30d' } = req.query;

  const stats = await AnalysisModel.getStats({
    type: 'stock-analysis',
    symbol,
    sector,
    period,
  });

  res.json({
    success: true,
    data: {
      ...stats,
      type: 'stock-analysis',
      period,
    },
  });
});

// 获取分析师表现
export const getStockAnalysisPerformance = asyncHandler(async (req, res) => {
  const { authorId, period = '30d' } = req.query;

  if (!authorId) {
    throw new ValidationError('Author ID is required');
  }

  const performance = await AnalysisModel.getPerformance({
    authorId,
    type: 'stock-analysis',
    period,
  });

  res.json({
    success: true,
    data: {
      ...performance,
      type: 'stock-analysis',
      period,
    },
  });
});

// 获取预测准确率
export const getStockAnalysisAccuracy = asyncHandler(async (req, res) => {
  const { symbol, sector, period = '30d' } = req.query;

  const accuracy = await AnalysisModel.getAccuracy({
    type: 'stock-analysis',
    symbol,
    sector,
    period,
  });

  res.json({
    success: true,
    data: {
      ...accuracy,
      type: 'stock-analysis',
      period,
    },
  });
});
