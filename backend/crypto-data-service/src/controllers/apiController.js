/**
 * 增强API控制器 - 提供全面的数据查询和管理接口
 */

import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

const prisma = new PrismaClient();

/**
 * 获取增强市场概览
 */
export const getMarketOverview = async (req, res) => {
  try {
    // 获取最新的市场总览
    const latestOverview = await prisma.factCryptoMarketOverview.findFirst({
      orderBy: { asOf: 'desc' }
    });
    
    // 获取热门资产 (从扩展表)
    const topAssets = await prisma.factCryptoAssetIntradayExtended.findMany({
      where: {
        mcapUsd: { not: null },
        asOf: {
          gte: new Date(Date.now() - 30 * 60 * 1000) // 最近30分钟
        }
      },
      orderBy: { mcapUsd: 'desc' },
      take: 10,
      select: {
        symbol: true,
        priceUsd: true,
        mcapUsd: true,
        volume24hUsd: true,
        chg1hPct: true,
        chg24hPct: true,
        relativeVolume: true,
        hiLoRangePct: true,
        asOf: true
      }
    });
    
    // 获取异动币种
    const volatileAssets = await prisma.factCryptoAssetIntradayExtended.findMany({
      where: {
        OR: [
          { hiLoRangePct: { gte: 10 } },
          { relativeVolume: { gte: 2 } }
        ],
        asOf: {
          gte: new Date(Date.now() - 60 * 60 * 1000) // 最近1小时
        }
      },
      orderBy: { hiLoRangePct: 'desc' },
      take: 5,
      select: {
        symbol: true,
        priceUsd: true,
        chg1hPct: true,
        chg24hPct: true,
        hiLoRangePct: true,
        relativeVolume: true
      }
    });
    
    res.json({
      success: true,
      data: {
        overview: latestOverview,
        topAssets,
        volatileAssets,
        lastUpdate: latestOverview?.asOf || topAssets[0]?.asOf || null
      }
    });
    
  } catch (error) {
    logger.error('获取市场概览失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * 获取板块排行
 */
export const getSectorRankings = async (req, res) => {
  try {
    const { metric = 'return24hCapw', limit = 20 } = req.query;
    
    const validMetrics = ['return1hCapw', 'return24hCapw', 'return7dCapw', 
                         'return1hEqw', 'return24hEqw', 'return7dEqw', 'turnover24hUsd'];
    
    if (!validMetrics.includes(metric)) {
      return res.status(400).json({
        success: false,
        message: `无效的指标。支持: ${validMetrics.join(', ')}`
      });
    }

    const latestSectorData = await prisma.factCryptoSectorIntraday.findMany({
      orderBy: { asOf: 'desc' },
      take: 1,
      distinct: ['asOf']
    });

    if (latestSectorData.length === 0) {
      return res.status(404).json({
        success: false,
        message: '暂无板块数据'
      });
    }

    const latestTime = latestSectorData[0].asOf;
    
    const sectors = await prisma.factCryptoSectorIntraday.findMany({
      where: { asOf: latestTime },
      include: {
        dimCryptoSector: true
      },
      orderBy: { [metric]: 'desc' },
      take: parseInt(limit)
    });

    const rankings = sectors.map(sector => ({
      sectorId: sector.sectorId,
      sectorName: sector.dimCryptoSector?.sectorName || sector.sectorId,
      return1hCapw: sector.return1hCapw,
      return24hCapw: sector.return24hCapw,
      return7dCapw: sector.return7dCapw,
      return1hEqw: sector.return1hEqw,
      return24hEqw: sector.return24hEqw,
      return7dEqw: sector.return7dEqw,
      turnover24hUsd: sector.turnover24hUsd,
      sampleSize: sector.sampleSize,
      lastUpdate: latestTime
    }));

    res.json({
      success: true,
      data: rankings,
      metric: metric,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('获取板块排行失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取资产排行榜
 */
export const getAssetRankings = async (req, res) => {
  try {
    const { 
      sortBy = 'mcap', 
      order = 'desc', 
      limit = 50,
      poolType 
    } = req.query;
    
    // 构建查询条件
    let whereClause = {
      mcapUsd: { not: null },
      asOf: {
        gte: new Date(Date.now() - 30 * 60 * 1000) // 最近30分钟
      }
    };
    
    // 如果指定了池类型，只返回该池的币种
    if (poolType) {
      const poolSymbols = await prisma.cryptoWatchPool.findMany({
        where: { poolType, isActive: true },
        select: { symbol: true }
      });
      
      whereClause.symbol = {
        in: poolSymbols.map(p => p.symbol)
      };
    }
    
    // 排序字段映射
    const sortFields = {
      mcap: 'mcapUsd',
      volume: 'volume24hUsd',
      change1h: 'chg1hPct',
      change24h: 'chg24hPct',
      volatility: 'hiLoRangePct',
      relativeVolume: 'relativeVolume'
    };
    
    const orderBy = {};
    orderBy[sortFields[sortBy] || 'mcapUsd'] = order;
    
    const assets = await prisma.factCryptoAssetIntradayExtended.findMany({
      where: whereClause,
      orderBy,
      take: parseInt(limit),
      select: {
        symbol: true,
        priceUsd: true,
        mcapUsd: true,
        volume24hUsd: true,
        chg1hPct: true,
        chg24hPct: true,
        chg7dPct: true,
        hiLoRangePct: true,
        relativeVolume: true,
        liquidityScore: true,
        asOf: true
      }
    });
    
    res.json({
      success: true,
      data: {
        sortBy,
        order,
        poolType: poolType || 'all',
        count: assets.length,
        assets
      }
    });
    
  } catch (error) {
    logger.error('获取资产排行榜失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * 获取币池状态
 */
export const getPoolStatus = async (req, res) => {
  try {
    const { poolType } = req.query;
    
    const whereClause = {
      isActive: true,
      ...(poolType && { poolType })
    };
    
    const pools = await prisma.cryptoWatchPool.findMany({
      where: whereClause,
      orderBy: [
        { poolType: 'asc' },
        { priority: 'desc' },
        { entryDate: 'desc' }
      ]
    });
    
    // 按池类型分组
    const groupedPools = pools.reduce((acc, pool) => {
      if (!acc[pool.poolType]) {
        acc[pool.poolType] = [];
      }
      acc[pool.poolType].push(pool);
      return acc;
    }, {});
    
    // 统计信息
    const stats = await prisma.cryptoWatchPool.groupBy({
      by: ['poolType'],
      where: { isActive: true },
      _count: { symbol: true }
    });
    
    res.json({
      success: true,
      data: {
        pools: groupedPools,
        stats: stats.reduce((acc, s) => {
          acc[s.poolType] = s._count.symbol;
          return acc;
        }, {}),
        totalActive: pools.length
      }
    });
    
  } catch (error) {
    logger.error('获取币池状态失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * 获取K线数据
 */
export const getKlineData = async (req, res) => {
  try {
    const { symbol } = req.params;
    const { interval = '1d', limit = 100 } = req.query;
    
    const klines = await prisma.cryptoKline.findMany({
      where: {
        symbol: symbol.toUpperCase(),
        interval
      },
      orderBy: { openTime: 'desc' },
      take: parseInt(limit)
    });
    
    res.json({
      success: true,
      data: {
        symbol: symbol.toUpperCase(),
        interval,
        count: klines.length,
        klines: klines.reverse() // 按时间正序返回
      }
    });
    
  } catch (error) {
    logger.error(`获取 ${req.params.symbol} K线数据失败:`, error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * 获取技术指标
 */
export const getTechnicalIndicators = async (req, res) => {
  try {
    const { symbol } = req.params;
    const { interval = '1d', limit = 50 } = req.query;
    
    const indicators = await prisma.cryptoTechnicalIndicator.findMany({
      where: {
        symbol: symbol.toUpperCase(),
        interval
      },
      orderBy: { timestamp: 'desc' },
      take: parseInt(limit)
    });
    
    // 获取最新指标
    const latest = indicators[0];
    
    res.json({
      success: true,
      data: {
        symbol: symbol.toUpperCase(),
        interval,
        latest,
        history: indicators.reverse(), // 按时间正序返回
        count: indicators.length
      }
    });
    
  } catch (error) {
    logger.error(`获取 ${req.params.symbol} 技术指标失败:`, error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * 获取健康状态
 */
export const getHealthStatus = async (req, res) => {
  try {
    // 检查数据库连接
    await prisma.$queryRaw`SELECT 1`;
    
    // 检查最近数据
    const latestData = await prisma.factCryptoAssetIntradayExtended.findFirst({
      orderBy: { asOf: 'desc' }
    });
    
    const dataAge = latestData ? 
      Math.floor((Date.now() - new Date(latestData.asOf).getTime()) / 1000 / 60) : null;
    
    // 检查币池状态
    const poolStats = await prisma.cryptoWatchPool.groupBy({
      by: ['poolType'],
      where: { isActive: true },
      _count: { symbol: true }
    });
    
    // 检查K线数据
    const klineCount = await prisma.cryptoKline.count({
      where: {
        openTime: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // 最近24小时
        }
      }
    });
    
    // 检查技术指标
    const indicatorCount = await prisma.cryptoTechnicalIndicator.count({
      where: {
        timestamp: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // 最近24小时
        }
      }
    });
    
    const isHealthy = dataAge !== null && dataAge < 30;
    
    res.json({
      success: true,
      status: isHealthy ? 'healthy' : 'warning',
      timestamp: new Date().toISOString(),
      data: {
        database: 'connected',
        latestDataAge: dataAge ? `${dataAge} 分钟前` : '无数据',
        pools: poolStats.reduce((acc, p) => {
          acc[p.poolType] = p._count.symbol;
          return acc;
        }, {}),
        klineCount24h: klineCount,
        indicatorCount24h: indicatorCount,
        checks: {
          dataFreshness: dataAge !== null && dataAge < 30,
          poolsActive: poolStats.length > 0,
          klinesRecent: klineCount > 0,
          indicatorsRecent: indicatorCount > 0
        }
      }
    });
    
  } catch (error) {
    logger.error('健康检查失败:', error);
    res.status(500).json({
      success: false,
      status: 'unhealthy',
      error: error.message
    });
  }
};

/**
 * 获取异动币种
 */
export const getVolatileAssets = async (req, res) => {
  try {
    const { 
      minVolatility = 10, 
      minRelativeVolume = 2, 
      limit = 20 
    } = req.query;
    
    const assets = await prisma.factCryptoAssetIntradayExtended.findMany({
      where: {
        OR: [
          { hiLoRangePct: { gte: parseFloat(minVolatility) } },
          { relativeVolume: { gte: parseFloat(minRelativeVolume) } }
        ],
        asOf: {
          gte: new Date(Date.now() - 2 * 60 * 60 * 1000) // 最近2小时
        }
      },
      orderBy: [
        { hiLoRangePct: 'desc' },
        { relativeVolume: 'desc' }
      ],
      take: parseInt(limit),
      select: {
        symbol: true,
        priceUsd: true,
        chg1hPct: true,
        chg24hPct: true,
        hiLoRangePct: true,
        relativeVolume: true,
        volume24hUsd: true,
        mcapUsd: true,
        asOf: true
      }
    });
    
    res.json({
      success: true,
      data: {
        count: assets.length,
        filters: {
          minVolatility: parseFloat(minVolatility),
          minRelativeVolume: parseFloat(minRelativeVolume)
        },
        assets
      }
    });
    
  } catch (error) {
    logger.error('获取异动币种失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * 获取数据统计
 */
export const getDataStats = async (req, res) => {
  try {
    const stats = {};
    
    // 资产数据统计
    const assetStats = await prisma.factCryptoAssetIntradayExtended.aggregate({
      _count: { symbol: true },
      _max: { asOf: true }
    });
    
    // K线数据统计
    const klineStats = await prisma.cryptoKline.groupBy({
      by: ['interval'],
      _count: { symbol: true },
      _max: { openTime: true }
    });
    
    // 技术指标统计
    const indicatorStats = await prisma.cryptoTechnicalIndicator.groupBy({
      by: ['interval'],
      _count: { symbol: true },
      _max: { timestamp: true }
    });
    
    // 币池统计
    const poolStats = await prisma.cryptoWatchPool.groupBy({
      by: ['poolType', 'isActive'],
      _count: { symbol: true }
    });
    
    res.json({
      success: true,
      data: {
        assets: {
          total: assetStats._count.symbol,
          lastUpdate: assetStats._max.asOf
        },
        klines: klineStats.reduce((acc, k) => {
          acc[k.interval] = {
            count: k._count.symbol,
            lastUpdate: k._max.openTime
          };
          return acc;
        }, {}),
        indicators: indicatorStats.reduce((acc, i) => {
          acc[i.interval] = {
            count: i._count.symbol,
            lastUpdate: i._max.timestamp
          };
          return acc;
        }, {}),
        pools: poolStats.reduce((acc, p) => {
          const key = `${p.poolType}_${p.isActive ? 'active' : 'inactive'}`;
          acc[key] = p._count.symbol;
          return acc;
        }, {})
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('获取数据统计失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};