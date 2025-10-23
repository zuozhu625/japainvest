/**
 * 美股数据API控制器
 * 处理HTTP请求，调用服务层，返回标准化响应
 */

import UsStockService from '../services/markets/UsStockService.js';
import RedisCache from '../utils/RedisCache.js';
import logger from '../logger.js';

class UsStockController {
  constructor() {
    this.stockService = new UsStockService();
    this.cache = new RedisCache();
  }

  /**
   * 获取市场总览
   * GET /api/us-stock/overview
   */
  async getMarketOverview(req, res) {
    try {
      logger.info('📊 收到市场总览请求');
      
      // 先尝试从缓存获取
      let cachedData = await this.cache.getMarketOverview();
      
      if (cachedData && !cachedData.stale) {
        return res.json({
          success: true,
          message: '市场总览获取成功 (缓存)',
          data: cachedData,
          source: 'cache'
        });
      }
      
      // 缓存未命中或数据过期，从数据库获取最新数据
      const result = await this.stockService.collectMarketOverview();
      
      if (result.success) {
        // 更新缓存
        await this.cache.cacheMarketOverview(result.data);
        
        return res.json({
          success: true,
          message: '市场总览获取成功',
          data: result.data,
          source: 'fresh'
        });
      } else {
        // 如果有过期缓存，返回过期数据
        if (cachedData) {
          return res.json({
            success: true,
            message: '市场总览获取成功 (过期缓存)',
            data: cachedData,
            source: 'stale_cache'
          });
        }
        
        throw new Error('无法获取市场数据');
      }
      
    } catch (error) {
      logger.error('❌ 市场总览获取失败:', error);
      res.status(500).json({
        success: false,
        message: '市场总览获取失败',
        error: error.message
      });
    }
  }

  /**
   * 获取个股快照数据
   * GET /api/us-stock/snapshot/:symbol
   */
  async getStockSnapshot(req, res) {
    try {
      const { symbol } = req.params;
      logger.info(`📊 收到个股快照请求: ${symbol}`);
      
      // 从数据库获取最新快照
      const snapshot = await this.stockService.prisma.factUsStockSnapshot.findFirst({
        where: { symbol: symbol.toUpperCase() },
        orderBy: { asOf: 'desc' },
        include: {
          stock: {
            select: {
              name: true,
              exchange: true,
              sectorId: true
            }
          }
        }
      });
      
      if (!snapshot) {
        return res.status(404).json({
          success: false,
          message: `未找到股票 ${symbol} 的数据`
        });
      }
      
      res.json({
        success: true,
        message: '个股快照获取成功',
        data: snapshot
      });
      
    } catch (error) {
      logger.error(`❌ 个股快照获取失败 [${req.params.symbol}]:`, error);
      res.status(500).json({
        success: false,
        message: '个股快照获取失败',
        error: error.message
      });
    }
  }

  /**
   * 获取热门股票榜单
   * GET /api/us-stock/rankings/hot
   */
  async getHotStocks(req, res) {
    try {
      const { limit = 20 } = req.query;
      logger.info(`📊 收到热门股票榜单请求: limit=${limit}`);
      
      // 先尝试从缓存获取
      let cachedData = await this.cache.getHotStocks();
      
      if (cachedData) {
        return res.json({
          success: true,
          message: '热门股票榜单获取成功',
          data: {
            stocks: cachedData.stocks.slice(0, parseInt(limit)),
            totalCount: cachedData.count,
            lastUpdate: cachedData.lastUpdate
          },
          source: 'cache'
        });
      }
      
      // 缓存未命中，从数据库查询
      const hotStocks = await this.stockService.prisma.factUsStockSnapshot.findMany({
        where: {
          heatScore: { not: null },
          turnoverUsd: { gt: 10000000 } // 成交额大于1000万美元
        },
        orderBy: { heatScore: 'desc' },
        take: parseInt(limit),
        include: {
          stock: {
            select: {
              name: true,
              exchange: true,
              sectorId: true
            }
          }
        }
      });
      
      // 更新缓存
      await this.cache.cacheHotStocks(hotStocks);
      
      res.json({
        success: true,
        message: '热门股票榜单获取成功',
        data: {
          stocks: hotStocks,
          totalCount: hotStocks.length,
          lastUpdate: new Date().toISOString()
        },
        source: 'database'
      });
      
    } catch (error) {
      logger.error('❌ 热门股票榜单获取失败:', error);
      res.status(500).json({
        success: false,
        message: '热门股票榜单获取失败',
        error: error.message
      });
    }
  }

  /**
   * 获取涨跌幅榜单
   * GET /api/us-stock/rankings/gainers-losers
   */
  async getGainersLosers(req, res) {
    try {
      const { limit = 10 } = req.query;
      logger.info(`📊 收到涨跌幅榜单请求: limit=${limit}`);
      
      // 先尝试从缓存获取
      let cachedData = await this.cache.getGainersLosers();
      
      if (cachedData.gainers && cachedData.losers) {
        return res.json({
          success: true,
          message: '涨跌幅榜单获取成功',
          data: {
            gainers: cachedData.gainers.stocks.slice(0, parseInt(limit)),
            losers: cachedData.losers.stocks.slice(0, parseInt(limit)),
            lastUpdate: cachedData.gainers.lastUpdate
          },
          source: 'cache'
        });
      }
      
      // 缓存未命中，从数据库查询
      const [gainers, losers] = await Promise.all([
        // 涨幅榜
        this.stockService.prisma.factUsStockSnapshot.findMany({
          where: {
            chgIntradayPct: { gt: 0 },
            turnoverUsd: { gt: 5000000 } // 成交额大于500万美元
          },
          orderBy: { chgIntradayPct: 'desc' },
          take: parseInt(limit),
          include: {
            stock: {
              select: {
                name: true,
                exchange: true,
                sectorId: true
              }
            }
          }
        }),
        // 跌幅榜
        this.stockService.prisma.factUsStockSnapshot.findMany({
          where: {
            chgIntradayPct: { lt: 0 },
            turnoverUsd: { gt: 5000000 }
          },
          orderBy: { chgIntradayPct: 'asc' },
          take: parseInt(limit),
          include: {
            stock: {
              select: {
                name: true,
                exchange: true,
                sectorId: true
              }
            }
          }
        })
      ]);
      
      // 更新缓存
      await this.cache.cacheGainersLosers(gainers, losers);
      
      res.json({
        success: true,
        message: '涨跌幅榜单获取成功',
        data: {
          gainers,
          losers,
          lastUpdate: new Date().toISOString()
        },
        source: 'database'
      });
      
    } catch (error) {
      logger.error('❌ 涨跌幅榜单获取失败:', error);
      res.status(500).json({
        success: false,
        message: '涨跌幅榜单获取失败',
        error: error.message
      });
    }
  }

  /**
   * 获取板块榜单
   * GET /api/us-stock/sectors/rankings
   */
  async getSectorRankings(req, res) {
    try {
      logger.info('📊 收到板块榜单请求');
      
      // 先尝试从缓存获取
      let cachedData = await this.cache.getSectorRankings();
      
      if (cachedData.topReturn && cachedData.topFlow) {
        return res.json({
          success: true,
          message: '板块榜单获取成功',
          data: {
            topReturn: cachedData.topReturn.sectors,
            topFlow: cachedData.topFlow.sectors,
            lastUpdate: cachedData.topReturn.lastUpdate
          },
          source: 'cache'
        });
      }
      
      // 缓存未命中，从数据库查询
      const sectorData = await this.stockService.prisma.factUsMarketOverview.findMany({
        where: {
          sectorId: { not: null },
          indexCode: 'SECTOR'
        },
        orderBy: { asOf: 'desc' },
        take: 11, // 11个板块
        include: {
          sector: {
            select: {
              sectorName: true,
              description: true
            }
          }
        }
      });
      
      // 按收益率排序
      const topReturn = [...sectorData].sort((a, b) => 
        (b.sectorReturnCapw24h || 0) - (a.sectorReturnCapw24h || 0)
      );
      
      // 按资金流排序
      const topFlow = [...sectorData].sort((a, b) => 
        (b.sectorFlowProxyPct20m || 0) - (a.sectorFlowProxyPct20m || 0)
      );
      
      // 更新缓存
      await this.cache.cacheSectorData(sectorData);
      
      res.json({
        success: true,
        message: '板块榜单获取成功',
        data: {
          topReturn,
          topFlow,
          lastUpdate: new Date().toISOString()
        },
        source: 'database'
      });
      
    } catch (error) {
      logger.error('❌ 板块榜单获取失败:', error);
      res.status(500).json({
        success: false,
        message: '板块榜单获取失败',
        error: error.message
      });
    }
  }

  /**
   * 获取K线数据
   * GET /api/us-stock/kline/:symbol
   */
  async getKlineData(req, res) {
    try {
      const { symbol } = req.params;
      const { interval = '5m', limit = 100 } = req.query;
      
      logger.info(`📊 收到K线数据请求: ${symbol} [${interval}]`);
      
      const klines = await this.stockService.prisma.factUsStockKline.findMany({
        where: {
          symbol: symbol.toUpperCase(),
          interval
        },
        orderBy: { tsOpen: 'desc' },
        take: parseInt(limit)
      });
      
      res.json({
        success: true,
        message: 'K线数据获取成功',
        data: {
          symbol: symbol.toUpperCase(),
          interval,
          klines: klines.reverse(), // 按时间正序返回
          count: klines.length
        }
      });
      
    } catch (error) {
      logger.error(`❌ K线数据获取失败 [${req.params.symbol}]:`, error);
      res.status(500).json({
        success: false,
        message: 'K线数据获取失败',
        error: error.message
      });
    }
  }

  /**
   * 获取技术指标
   * GET /api/us-stock/technicals/:symbol
   */
  async getTechnicals(req, res) {
    try {
      const { symbol } = req.params;
      const { interval = '5m' } = req.query;
      
      logger.info(`📊 收到技术指标请求: ${symbol} [${interval}]`);
      
      const technicals = await this.stockService.prisma.factUsStockTechnical.findFirst({
        where: {
          symbol: symbol.toUpperCase(),
          interval
        },
        orderBy: { asOf: 'desc' }
      });
      
      if (!technicals) {
        return res.status(404).json({
          success: false,
          message: `未找到股票 ${symbol} 的技术指标数据`
        });
      }
      
      res.json({
        success: true,
        message: '技术指标获取成功',
        data: technicals
      });
      
    } catch (error) {
      logger.error(`❌ 技术指标获取失败 [${req.params.symbol}]:`, error);
      res.status(500).json({
        success: false,
        message: '技术指标获取失败',
        error: error.message
      });
    }
  }

  /**
   * 手动触发数据收集
   * POST /api/us-stock/collect
   */
  async triggerDataCollection(req, res) {
    try {
      const { type = 'all' } = req.body;
      logger.info(`🎯 收到手动触发数据收集请求: ${type}`);
      
      const startTime = Date.now();
      let results = {};
      
      if (type === 'all' || type === 'market') {
        logger.info('🚀 开始收集市场总览数据...');
        results.market = await this.stockService.collectMarketOverview();
      }
      
      if (type === 'all' || type === 'stocks') {
        logger.info('🚀 开始收集个股数据...');
        results.stocks = await this.stockService.collectStockData();
      }
      
      const duration = Date.now() - startTime;
      
      res.json({
        success: true,
        message: '数据收集已完成',
        data: {
          type,
          results,
          duration,
          timestamp: new Date().toISOString()
        }
      });
      
    } catch (error) {
      logger.error('❌ 手动数据收集失败:', error);
      res.status(500).json({
        success: false,
        message: '数据收集失败',
        error: error.message
      });
    }
  }

  /**
   * 获取服务健康状态
   * GET /api/us-stock/health
   */
  async getHealthStatus(req, res) {
    try {
      const status = await this.stockService.getHealthStatus();
      
      // 缓存健康状态
      await this.cache.cacheHealthStatus(status);
      
      res.json({
        success: true,
        message: '健康检查完成',
        data: status
      });
      
    } catch (error) {
      logger.error('❌ 健康检查失败:', error);
      res.status(500).json({
        success: false,
        message: '健康检查失败',
        error: error.message
      });
    }
  }

  /**
   * 获取缓存统计
   * GET /api/us-stock/cache/stats
   */
  async getCacheStats(req, res) {
    try {
      const stats = await this.cache.getCacheStats();
      
      res.json({
        success: true,
        message: '缓存统计获取成功',
        data: stats
      });
      
    } catch (error) {
      logger.error('❌ 缓存统计获取失败:', error);
      res.status(500).json({
        success: false,
        message: '缓存统计获取失败',
        error: error.message
      });
    }
  }

  /**
   * 清除缓存
   * DELETE /api/us-stock/cache
   */
  async clearCache(req, res) {
    try {
      const { pattern = '*' } = req.query;
      
      await this.cache.clearCache(pattern);
      
      res.json({
        success: true,
        message: `缓存清除成功: ${pattern}`
      });
      
    } catch (error) {
      logger.error('❌ 缓存清除失败:', error);
      res.status(500).json({
        success: false,
        message: '缓存清除失败',
        error: error.message
      });
    }
  }
}

export default UsStockController;
