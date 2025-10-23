import { ArticleModel } from '../models/Article.js';
import { AnalysisModel } from '../models/Analysis.js';
import { MarketDataModel } from '../models/MarketData.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError, ValidationError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// 获取数字货币新闻列表
export const getCryptoNews = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    subcategory,
    status = 'published',
    featured,
    symbol,
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    category: 'crypto-news', // 固定为数字货币新闻
    subcategory,
    status,
    featured: featured === 'true' ? true : featured === 'false' ? false : undefined,
    symbol,
    sortBy,
    sortOrder,
  };

  const result = await ArticleModel.findMany(options);

  res.json({
    success: true,
    data: result.articles,
    pagination: result.pagination,
    category: 'crypto-news',
  });
});

// 获取单篇数字货币新闻
export const getCryptoArticle = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  let article;
  
  // 判断是ID还是slug
  if (id.match(/^[a-zA-Z0-9_-]+$/)) {
    article = await ArticleModel.findBySlug(id);
  } else {
    article = await ArticleModel.findById(id);
  }

  if (!article || article.category !== 'crypto-news') {
    throw new AppError('Crypto article not found', 404);
  }

  // 获取相关数字货币文章
  const relatedArticles = await ArticleModel.getRelated(article.id, 'crypto-news');

  res.json({
    success: true,
    data: {
      ...article,
      relatedArticles,
    },
    category: 'crypto-news',
  });
});

// 创建数字货币新闻
export const createCryptoNews = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    summary,
    slug,
    subcategory = '市场动向',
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
    symbol, // 数字货币符号 (BTC, ETH等)
    tagNames = [],
    publishedAt,
  } = req.body;

  // 验证必填字段
  if (!title || !content || !authorId) {
    throw new ValidationError('Title, content, and authorId are required');
  }

  // 验证数字货币符号
  const validCryptoSymbols = ['BTC', 'ETH', 'ADA', 'DOT', 'LINK', 'UNI', 'AAVE', 'COMP', 'SUSHI', 'YFI'];
  if (symbol && !validCryptoSymbols.includes(symbol.toUpperCase())) {
    throw new ValidationError('Invalid crypto symbol');
  }

  const articleData = {
    title,
    content,
    summary,
    slug,
    category: 'crypto-news', // 固定分类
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
    symbol,
    publishedAt: publishedAt ? new Date(publishedAt) : (status === 'published' ? new Date() : null),
    tagNames: [...tagNames, symbol ? symbol.toUpperCase() : null].filter(Boolean),
  };

  const article = await ArticleModel.create(articleData);

  logger.info(`Crypto article created: ${article.id} by user: ${req.user?.id || 'system'}`);

  res.status(201).json({
    success: true,
    data: article,
    category: 'crypto-news',
  });
});

// 更新数字货币新闻
export const updateCryptoNews = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // 确保分类不变
  updateData.category = 'crypto-news';

  const article = await ArticleModel.update(id, updateData);

  if (!article || article.category !== 'crypto-news') {
    throw new AppError('Crypto article not found', 404);
  }

  logger.info(`Crypto article updated: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: article,
    category: 'crypto-news',
  });
});

// 删除数字货币新闻
export const deleteCryptoNews = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const article = await ArticleModel.findById(id);
  if (!article || article.category !== 'crypto-news') {
    throw new AppError('Crypto article not found', 404);
  }

  const success = await ArticleModel.delete(id);

  if (!success) {
    throw new AppError('Failed to delete crypto article', 500);
  }

  logger.info(`Crypto article deleted: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    message: 'Crypto article deleted successfully',
    category: 'crypto-news',
  });
});

// 获取数字货币市场数据
export const getCryptoMarketData = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const marketData = await MarketDataModel.findBySymbol(symbol, 'crypto');

  if (!marketData) {
    throw new AppError('Crypto market data not found', 404);
  }

  res.json({
    success: true,
    data: marketData,
    symbol: symbol.toUpperCase(),
    type: 'crypto',
  });
});

// 获取数字货币分析
export const getCryptoAnalysis = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const options = {
    type: 'crypto-analysis',
    symbol: symbol ? symbol.toUpperCase() : undefined,
    status: 'active',
    sortBy: 'publishedAt',
    sortOrder: 'desc',
  };

  const analyses = await AnalysisModel.findMany(options);

  res.json({
    success: true,
    data: analyses,
    type: 'crypto-analysis',
    symbol: symbol?.toUpperCase(),
  });
});

// 获取热门数字货币新闻
export const getCryptoPopular = asyncHandler(async (req, res) => {
  const { limit = 10, subcategory, symbol } = req.query;

  const articles = await ArticleModel.getPopular(
    Math.min(parseInt(limit), 50),
    'crypto-news',
    { subcategory, symbol }
  );

  res.json({
    success: true,
    data: articles,
    category: 'crypto-news',
  });
});

// 搜索数字货币新闻
export const searchCryptoNews = asyncHandler(async (req, res) => {
  const {
    q: search,
    page = 1,
    limit = 10,
    subcategory,
    symbol,
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  if (!search) {
    throw new ValidationError('Search query is required');
  }

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    category: 'crypto-news',
    subcategory,
    symbol,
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
    category: 'crypto-news',
  });
});

// 根据交易符号获取相关内容
export const getCryptoBySymbol = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const [articles, analyses, marketData] = await Promise.all([
    ArticleModel.findMany({
      category: 'crypto-news',
      symbol: symbol.toUpperCase(),
      status: 'published',
      limit: 10,
      sortBy: 'publishedAt',
      sortOrder: 'desc',
    }),
    AnalysisModel.findMany({
      type: 'crypto-analysis',
      symbol: symbol.toUpperCase(),
      status: 'active',
      limit: 5,
      sortBy: 'publishedAt',
      sortOrder: 'desc',
    }),
    MarketDataModel.findBySymbol(symbol, 'crypto'),
  ]);

  res.json({
    success: true,
    data: {
      symbol: symbol.toUpperCase(),
      type: 'crypto',
      articles: articles.articles,
      analyses,
      marketData,
    },
  });
});
