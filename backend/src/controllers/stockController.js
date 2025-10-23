import { ArticleModel } from '../models/Article.js';
import { AnalysisModel } from '../models/Analysis.js';
import { MarketDataModel } from '../models/MarketData.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError, ValidationError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// 获取股票新闻列表
export const getStockNews = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    subcategory,
    status = 'published',
    featured,
    symbol,
    sector,
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    category: 'stock-news', // 固定为股票新闻
    subcategory,
    status,
    featured: featured === 'true' ? true : featured === 'false' ? false : undefined,
    symbol,
    sector,
    sortBy,
    sortOrder,
  };

  const result = await ArticleModel.findMany(options);

  res.json({
    success: true,
    data: result.articles,
    pagination: result.pagination,
    category: 'stock-news',
  });
});

// 获取单篇股票新闻
export const getStockArticle = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  let article;
  
  // 判断是ID还是slug
  if (id.match(/^[a-zA-Z0-9_-]+$/)) {
    article = await ArticleModel.findBySlug(id);
  } else {
    article = await ArticleModel.findById(id);
  }

  if (!article || article.category !== 'stock-news') {
    throw new AppError('Stock article not found', 404);
  }

  // 获取相关股票文章
  const relatedArticles = await ArticleModel.getRelated(article.id, 'stock-news');

  res.json({
    success: true,
    data: {
      ...article,
      relatedArticles,
    },
    category: 'stock-news',
  });
});

// 创建股票新闻
export const createStockNews = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    summary,
    slug,
    subcategory = '企业财报',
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
    symbol, // 股票代码 (AAPL, TSLA, 7203等)
    sector, // 行业分类
    companyName, // 公司名称
    tagNames = [],
    publishedAt,
  } = req.body;

  // 验证必填字段
  if (!title || !content || !authorId) {
    throw new ValidationError('Title, content, and authorId are required');
  }

  // 验证股票代码格式（日本股票：4位数字，美国股票：字母）
  if (symbol) {
    const isJapaneseStock = /^\d{4}$/.test(symbol);
    const isUSStock = /^[A-Z]{1,5}$/.test(symbol);
    
    if (!isJapaneseStock && !isUSStock) {
      throw new ValidationError('Invalid stock symbol format');
    }
  }

  const articleData = {
    title,
    content,
    summary,
    slug,
    category: 'stock-news', // 固定分类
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
    sector,
    companyName,
    publishedAt: publishedAt ? new Date(publishedAt) : (status === 'published' ? new Date() : null),
    tagNames: [...tagNames, symbol, companyName, sector].filter(Boolean),
  };

  const article = await ArticleModel.create(articleData);

  logger.info(`Stock article created: ${article.id} by user: ${req.user?.id || 'system'}`);

  res.status(201).json({
    success: true,
    data: article,
    category: 'stock-news',
  });
});

// 更新股票新闻
export const updateStockNews = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // 确保分类不变
  updateData.category = 'stock-news';

  const article = await ArticleModel.update(id, updateData);

  if (!article || article.category !== 'stock-news') {
    throw new AppError('Stock article not found', 404);
  }

  logger.info(`Stock article updated: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    data: article,
    category: 'stock-news',
  });
});

// 删除股票新闻
export const deleteStockNews = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const article = await ArticleModel.findById(id);
  if (!article || article.category !== 'stock-news') {
    throw new AppError('Stock article not found', 404);
  }

  const success = await ArticleModel.delete(id);

  if (!success) {
    throw new AppError('Failed to delete stock article', 500);
  }

  logger.info(`Stock article deleted: ${id} by user: ${req.user?.id || 'system'}`);

  res.json({
    success: true,
    message: 'Stock article deleted successfully',
    category: 'stock-news',
  });
});

// 获取股票市场数据
export const getStockMarketData = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const marketData = await MarketDataModel.findBySymbol(symbol, 'stock');

  if (!marketData) {
    throw new AppError('Stock market data not found', 404);
  }

  res.json({
    success: true,
    data: marketData,
    symbol: symbol.toUpperCase(),
    type: 'stock',
  });
});

// 获取股票分析
export const getStockAnalysis = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const options = {
    type: 'stock-analysis',
    symbol: symbol ? symbol.toUpperCase() : undefined,
    status: 'active',
    sortBy: 'publishedAt',
    sortOrder: 'desc',
  };

  const analyses = await AnalysisModel.findMany(options);

  res.json({
    success: true,
    data: analyses,
    type: 'stock-analysis',
    symbol: symbol?.toUpperCase(),
  });
});

// 获取热门股票新闻
export const getStockPopular = asyncHandler(async (req, res) => {
  const { limit = 10, subcategory, symbol, sector } = req.query;

  const articles = await ArticleModel.getPopular(
    Math.min(parseInt(limit), 50),
    'stock-news',
    { subcategory, symbol, sector }
  );

  res.json({
    success: true,
    data: articles,
    category: 'stock-news',
  });
});

// 搜索股票新闻
export const searchStockNews = asyncHandler(async (req, res) => {
  const {
    q: search,
    page = 1,
    limit = 10,
    subcategory,
    symbol,
    sector,
    sortBy = 'publishedAt',
    sortOrder = 'desc',
  } = req.query;

  if (!search) {
    throw new ValidationError('Search query is required');
  }

  const options = {
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 50),
    category: 'stock-news',
    subcategory,
    symbol,
    sector,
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
    category: 'stock-news',
  });
});

// 根据股票代码获取相关内容
export const getStockBySymbol = asyncHandler(async (req, res) => {
  const { symbol } = req.params;

  const [articles, analyses, marketData] = await Promise.all([
    ArticleModel.findMany({
      category: 'stock-news',
      symbol: symbol.toUpperCase(),
      status: 'published',
      limit: 10,
      sortBy: 'publishedAt',
      sortOrder: 'desc',
    }),
    AnalysisModel.findMany({
      type: 'stock-analysis',
      symbol: symbol.toUpperCase(),
      status: 'active',
      limit: 5,
      sortBy: 'publishedAt',
      sortOrder: 'desc',
    }),
    MarketDataModel.findBySymbol(symbol, 'stock'),
  ]);

  res.json({
    success: true,
    data: {
      symbol: symbol.toUpperCase(),
      type: 'stock',
      articles: articles.articles,
      analyses,
      marketData,
    },
  });
});

// 根据行业获取相关内容
export const getStockBySector = asyncHandler(async (req, res) => {
  const { sector } = req.params;
  const { limit = 20 } = req.query;

  const [articles, analyses] = await Promise.all([
    ArticleModel.findMany({
      category: 'stock-news',
      sector,
      status: 'published',
      limit: parseInt(limit),
      sortBy: 'publishedAt',
      sortOrder: 'desc',
    }),
    AnalysisModel.findMany({
      type: 'stock-analysis',
      sector,
      status: 'active',
      limit: Math.min(parseInt(limit), 10),
      sortBy: 'publishedAt',
      sortOrder: 'desc',
    }),
  ]);

  res.json({
    success: true,
    data: {
      sector,
      type: 'stock',
      articles: articles.articles,
      analyses,
    },
  });
});
