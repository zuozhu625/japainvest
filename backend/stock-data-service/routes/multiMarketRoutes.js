/**
 * 多市场API路由
 * 提供跨市场的统一API接口
 */

import express from 'express';
import MultiMarketService from '../services/MultiMarketService.js';
import { getAllMarketsStatus, getSupportedMarkets } from '../config/index.js';
import logger from '../logger.js';

const router = express.Router();
const multiMarketService = new MultiMarketService();

// ========== 全局市场接口 ==========

/**
 * 获取所有支持的市场
 */
router.get('/markets', async (req, res) => {
  try {
    const markets = getSupportedMarkets();
    const marketStatuses = getAllMarketsStatus();
    
    res.json({
      success: true,
      data: {
        supportedMarkets: markets,
        marketStatuses,
        totalMarkets: markets.length
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('❌ 获取市场列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取市场列表失败',
      error: error.message
    });
  }
});

/**
 * 获取全球市场状态
 */
router.get('/markets/status', async (req, res) => {
  try {
    const globalStatus = await multiMarketService.getGlobalMarketStatus();
    
    res.json({
      success: true,
      data: globalStatus
    });
    
  } catch (error) {
    logger.error('❌ 获取全球市场状态失败:', error);
    res.status(500).json({
      success: false,
      message: '获取全球市场状态失败',
      error: error.message
    });
  }
});

/**
 * 获取全球热门股票
 */
router.get('/stocks/hot/global', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const globalHotStocks = await multiMarketService.getGlobalHotStocks(limit);
    
    res.json({
      success: true,
      data: globalHotStocks
    });
    
  } catch (error) {
    logger.error('❌ 获取全球热门股票失败:', error);
    res.status(500).json({
      success: false,
      message: '获取全球热门股票失败',
      error: error.message
    });
  }
});

/**
 * 获取全球健康状态
 */
router.get('/health/global', async (req, res) => {
  try {
    const healthStatus = await multiMarketService.getAllMarketsHealthStatus();
    
    res.json({
      success: true,
      data: healthStatus
    });
    
  } catch (error) {
    logger.error('❌ 获取全球健康状态失败:', error);
    res.status(500).json({
      success: false,
      message: '获取全球健康状态失败',
      error: error.message
    });
  }
});

// ========== 特定市场接口 ==========

/**
 * 获取指定市场的总览数据
 */
router.get('/:market/overview', async (req, res) => {
  try {
    const { market } = req.params;
    const service = multiMarketService.getMarketService(market);
    
    // 从数据库获取最新市场总览数据
    const overview = await service.prisma.factMarketOverview.findMany({
      where: { market: market.toUpperCase() },
      orderBy: { asOf: 'desc' },
      take: 20,
      include: {
        index: true,
        sector: true
      }
    });
    
    res.json({
      success: true,
      data: {
        market: market.toUpperCase(),
        overview,
        count: overview.length,
        lastUpdate: overview[0]?.asOf
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error(`❌ [${req.params.market}] 获取市场总览失败:`, error);
    res.status(500).json({
      success: false,
      message: '获取市场总览失败',
      error: error.message
    });
  }
});

/**
 * 获取指定市场的股票快照
 */
router.get('/:market/snapshot/:symbol', async (req, res) => {
  try {
    const { market, symbol } = req.params;
    const snapshot = await multiMarketService.getStockSnapshot(market, symbol);
    
    if (!snapshot) {
      return res.status(404).json({
        success: false,
        message: '股票快照不存在',
        market,
        symbol
      });
    }
    
    res.json({
      success: true,
      data: snapshot,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error(`❌ [${req.params.market}] 获取股票快照失败 [${req.params.symbol}]:`, error);
    res.status(500).json({
      success: false,
      message: '获取股票快照失败',
      error: error.message
    });
  }
});

/**
 * 获取指定市场的热门股票
 */
router.get('/:market/stocks/hot', async (req, res) => {
  try {
    const { market } = req.params;
    const limit = parseInt(req.query.limit) || 20;
    
    const hotStocks = await multiMarketService.getHotStocks(market, limit);
    
    res.json({
      success: true,
      data: {
        market: market.toUpperCase(),
        hotStocks,
        count: hotStocks.length
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error(`❌ [${req.params.market}] 获取热门股票失败:`, error);
    res.status(500).json({
      success: false,
      message: '获取热门股票失败',
      error: error.message
    });
  }
});

/**
 * 获取指定市场的K线数据
 */
router.get('/:market/kline/:symbol', async (req, res) => {
  try {
    const { market, symbol } = req.params;
    const { interval = '5m', limit = 100 } = req.query;
    
    const service = multiMarketService.getMarketService(market);
    
    const klines = await service.prisma.factStockKline.findMany({
      where: {
        market: market.toUpperCase(),
        symbol,
        interval
      },
      orderBy: { tsOpen: 'desc' },
      take: parseInt(limit)
    });
    
    res.json({
      success: true,
      data: {
        market: market.toUpperCase(),
        symbol,
        interval,
        klines: klines.reverse(), // 按时间正序返回
        count: klines.length
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error(`❌ [${req.params.market}] 获取K线数据失败 [${req.params.symbol}]:`, error);
    res.status(500).json({
      success: false,
      message: '获取K线数据失败',
      error: error.message
    });
  }
});

/**
 * 获取指定市场的技术指标
 */
router.get('/:market/technicals/:symbol', async (req, res) => {
  try {
    const { market, symbol } = req.params;
    const { interval = '5m' } = req.query;
    
    const service = multiMarketService.getMarketService(market);
    
    const technicals = await service.prisma.factStockTechnical.findFirst({
      where: {
        market: market.toUpperCase(),
        symbol,
        interval
      },
      orderBy: { asOf: 'desc' }
    });
    
    if (!technicals) {
      return res.status(404).json({
        success: false,
        message: '技术指标数据不存在',
        market,
        symbol,
        interval
      });
    }
    
    res.json({
      success: true,
      data: technicals,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error(`❌ [${req.params.market}] 获取技术指标失败 [${req.params.symbol}]:`, error);
    res.status(500).json({
      success: false,
      message: '获取技术指标失败',
      error: error.message
    });
  }
});

/**
 * 获取指定市场的健康状态
 */
router.get('/:market/health', async (req, res) => {
  try {
    const { market } = req.params;
    const service = multiMarketService.getMarketService(market);
    
    const healthStatus = await service.getHealthStatus();
    
    res.json({
      success: true,
      data: healthStatus
    });
    
  } catch (error) {
    logger.error(`❌ [${req.params.market}] 获取健康状态失败:`, error);
    res.status(500).json({
      success: false,
      message: '获取健康状态失败',
      error: error.message
    });
  }
});

// ========== 数据收集接口 ==========

/**
 * 手动触发全球数据收集
 */
router.post('/collect/global', async (req, res) => {
  try {
    const { type = 'all' } = req.body;
    let result;
    
    switch (type) {
      case 'overview':
        result = await multiMarketService.collectAllMarketsOverview();
        break;
      case 'stocks':
        result = await multiMarketService.collectAllMarketsStockData();
        break;
      case 'technicals':
        result = await multiMarketService.calculateAllMarketsTechnicals();
        break;
      case 'all':
      default:
        const overviewResult = await multiMarketService.collectAllMarketsOverview();
        const stocksResult = await multiMarketService.collectAllMarketsStockData();
        const technicalsResult = await multiMarketService.calculateAllMarketsTechnicals();
        
        result = {
          success: overviewResult.success || stocksResult.success || technicalsResult.success,
          overview: overviewResult,
          stocks: stocksResult,
          technicals: technicalsResult
        };
        break;
    }
    
    res.json({
      success: true,
      message: '全球数据收集任务已触发',
      data: result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('❌ 全球数据收集失败:', error);
    res.status(500).json({
      success: false,
      message: '全球数据收集失败',
      error: error.message
    });
  }
});

/**
 * 手动触发指定市场数据收集
 */
router.post('/:market/collect', async (req, res) => {
  try {
    const { market } = req.params;
    const { type = 'all' } = req.body;
    
    const service = multiMarketService.getMarketService(market);
    let result;
    
    switch (type) {
      case 'overview':
        result = await service.collectMarketOverview();
        break;
      case 'stocks':
        result = await service.collectStockData();
        break;
      case 'technicals':
        result = await service.calculateAllTechnicals();
        break;
      case 'all':
      default:
        const overviewResult = await service.collectMarketOverview();
        const stocksResult = await service.collectStockData();
        const technicalsResult = await service.calculateAllTechnicals();
        
        result = {
          success: overviewResult.success || stocksResult.success || technicalsResult.success,
          overview: overviewResult,
          stocks: stocksResult,
          technicals: technicalsResult
        };
        break;
    }
    
    res.json({
      success: true,
      message: `${market.toUpperCase()}市场数据收集任务已触发`,
      data: result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error(`❌ [${req.params.market}] 数据收集失败:`, error);
    res.status(500).json({
      success: false,
      message: '数据收集失败',
      error: error.message
    });
  }
});

export default router;
