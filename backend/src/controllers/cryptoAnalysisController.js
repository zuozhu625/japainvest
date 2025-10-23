import { AnalysisModel } from '../models/Analysis.js';
import { MarketDataModel } from '../models/MarketData.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError, ValidationError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// 获取数字货币分析列表
export const getCryptoAnalysisList = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    symbol,
    recommendation,
    authorId,
    featured,
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    type: 'crypto-analysis', // 固定为数字货币分析
    symbol,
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
    type: 'crypto-analysis',
  });
});

// 获取单篇数字货币分析
export const getCryptoAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const analysis = await AnalysisModel.findById(id);

  if (!analysis || analysis.type !== 'crypto-analysis') {
    throw new AppError('Crypto analysis not found', 404);
  }

  // 获取相关分析
  const relatedAnalyses = await AnalysisModel.getRelated(id, 'crypto-analysis');

  // 增加浏览量
  await AnalysisModel.incrementViewCount(id);

  res.json({
    success: true,
    data: {
      ...analysis,
      relatedAnalyses,
    },
    type: 'crypto-analysis',
  });
});

// 创建数字货币分析
export const createCryptoAnalysis = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    summary,
    symbol,
    symbolName,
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

  // 验证数字货币符号
  const validCryptoSymbols = ['BTC', 'ETH', 'ADA', 'DOT', 'LINK', 'UNI', 'AAVE', 'COMP', 'SUSHI', 'YFI'];
  if (!validCryptoSymbols.includes(symbol.toUpperCase())) {
    throw new ValidationError('Invalid crypto symbol');
  }

  // 获取当前市场价格
  const marketData = await MarketDataModel.findBySymbol(symbol, 'crypto');
  const actualCurrentPrice = currentPrice || (marketData ? marketData.price : null);

  const analysisData = {
    title,
    content,
    summary,
    type: 'crypto-analysis', // 固定类型
    symbol: symbol.toUpperCase(),
    symbolName: symbolName || symbol.toUpperCase(),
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

  logger.info(`Crypto analysis created: ${analysis.id} by user: ${req.user?.id || 'system'}`);

  res.status(201).json({
    success: true,
    data: analysis,
    type: 'crypto-analysis',
  });
});

// 更新数字货币分析
export const updateCryptoAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // 确保类型不变
  updateData.type = 'crypto-analysis';

  const analysis = await AnalysisModel.update(id, updateData);

  if (!analysis || analysis.type !== 'crypto-analysis') {
    throw new AppError('Crypto analysis not found', 404);
  }

  logger.info(`Crypto analysis updated: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: analysis,
    type: 'crypto-analysis',
  });
});

// 删除数字货币分析
export const deleteCryptoAnalysis = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const analysis = await AnalysisModel.findById(id);
  if (!analysis || analysis.type !== 'crypto-analysis') {
    throw new AppError('Crypto analysis not found', 404);
  }

  const success = await AnalysisModel.delete(id);

  if (!success) {
    throw new AppError('Failed to delete crypto analysis', 500);
  }

  logger.info(`Crypto analysis deleted: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    message: 'Crypto analysis deleted successfully',
    type: 'crypto-analysis',
  });
});

// 根据交易符号获取分析
export const getCryptoAnalysisBySymbol = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const options = {
    type: 'crypto-analysis',
    symbol: symbol.toUpperCase(),
    status: 'active',
    sortBy: 'publishedAt',
    sortOrder: 'desc',
    limit: 10,
  };

  const [analyses, marketData] = await Promise.all([
    AnalysisModel.findMany(options),
    MarketDataModel.findBySymbol(symbol, 'crypto'),
  ]);

  res.json({
    success: true,
    data: {
      symbol: symbol.toUpperCase(),
      type: 'crypto',
      analyses: analyses.analyses,
      marketData,
    },
  });
});

// 获取数字货币分析统计
export const getCryptoAnalysisStats = asyncHandler(async (req, res) => {
  const { symbol, period = '30d' } = req.query;

  const stats = await AnalysisModel.getStats({
    type: 'crypto-analysis',
    symbol,
    period,
  });

  res.json({
    success: true,
    data: {
      ...stats,
      type: 'crypto-analysis',
      period,
    },
  });
});

// 获取分析师表现
export const getCryptoAnalysisPerformance = asyncHandler(async (req, res) => {
  const { authorId, period = '30d' } = req.query;

  if (!authorId) {
    throw new ValidationError('Author ID is required');
  }

  const performance = await AnalysisModel.getPerformance({
    authorId,
    type: 'crypto-analysis',
    period,
  });

  res.json({
    success: true,
    data: {
      ...performance,
      type: 'crypto-analysis',
      period,
    },
  });
});

// 获取预测准确率
export const getCryptoAnalysisAccuracy = asyncHandler(async (req, res) => {
  const { symbol, period = '30d' } = req.query;

  const accuracy = await AnalysisModel.getAccuracy({
    type: 'crypto-analysis',
    symbol,
    period,
  });

  res.json({
    success: true,
    data: {
      ...accuracy,
      type: 'crypto-analysis',
      period,
    },
  });
});
