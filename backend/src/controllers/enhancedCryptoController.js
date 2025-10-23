/**
 * 增强版数字货币数据控制器
 * 提供增强数据收集的API接口
 */

import EnhancedCryptoService from '../services/EnhancedCryptoService.js';
import logger from '../utils/logger.js';

const enhancedService = new EnhancedCryptoService();

/**
 * 获取增强市场概览
 */
export const getEnhancedOverview = async (req, res) => {
  try {
    const result = await enhancedService.executeEnhancedCollection();
    
    if (result.success) {
      res.json({
        success: true,
        message: '增强市场概览获取成功',
        data: {
          timestamp: result.timestamp,
          totalAssets: result.totalAssets,
          hot200Count: result.hot200Count,
          emergingCount: result.emergingCount,
          duration: result.duration,
          lastUpdate: new Date().toISOString()
        }
      });
    } else {
      res.status(500).json({
        success: false,
        message: '获取增强市场概览失败',
        error: result.error
      });
    }
    
  } catch (error) {
    logger.error('获取增强市场概览失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取币池状态
 */
export const getPoolStatus = async (req, res) => {
  try {
    const poolStatus = await enhancedService.getPoolStatus();
    
    if (poolStatus) {
      res.json({
        success: true,
        message: '币池状态获取成功',
        data: poolStatus
      });
    } else {
      res.status(404).json({
        success: false,
        message: '币池状态不可用'
      });
    }
    
  } catch (error) {
    logger.error('获取币池状态失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 手动触发增强数据收集
 */
export const triggerEnhancedCollection = async (req, res) => {
  try {
    logger.info('🎯 收到手动触发增强数据收集请求');
    
    const result = await enhancedService.executeEnhancedCollection();
    
    if (result.success) {
      res.json({
        success: true,
        message: '增强数据收集已完成',
        data: {
          timestamp: result.timestamp,
          totalAssets: result.totalAssets,
          hot200Count: result.hot200Count,
          emergingCount: result.emergingCount,
          duration: result.duration
        }
      });
    } else {
      res.status(500).json({
        success: false,
        message: '增强数据收集失败',
        error: result.error
      });
    }
    
  } catch (error) {
    logger.error('手动触发增强数据收集失败:', error);
    res.status(500).json({
      success: false,
      message: '触发失败',
      error: error.message
    });
  }
};

/**
 * 获取热门200币池详情
 */
export const getHot200Pool = async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    
    // 检查是否有币池表
    let pools = [];
    try {
      pools = await enhancedService.prisma.cryptoWatchPool.findMany({
        where: {
          poolType: 'hot200',
          isActive: true
        },
        orderBy: [
          { priority: 'desc' },
          { entryDate: 'desc' }
        ],
        skip: parseInt(offset),
        take: parseInt(limit)
      });
    } catch (error) {
      logger.warn('币池表不存在，返回空数据');
    }
    
    const totalCount = pools.length > 0 ? await enhancedService.prisma.cryptoWatchPool.count({
      where: {
        poolType: 'hot200',
        isActive: true
      }
    }) : 0;
    
    res.json({
      success: true,
      message: '热门200币池获取成功',
      data: {
        pools,
        pagination: {
          total: totalCount,
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: parseInt(offset) + pools.length < totalCount
        }
      }
    });
    
  } catch (error) {
    logger.error('获取热门200币池失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取新兴大波动币池详情
 */
export const getEmergingPool = async (req, res) => {
  try {
    const { limit = 30, offset = 0 } = req.query;
    
    // 检查是否有币池表
    let pools = [];
    try {
      pools = await enhancedService.prisma.cryptoWatchPool.findMany({
        where: {
          poolType: 'emerging',
          isActive: true
        },
        orderBy: [
          { priority: 'desc' },
          { entryDate: 'desc' }
        ],
        skip: parseInt(offset),
        take: parseInt(limit)
      });
    } catch (error) {
      logger.warn('币池表不存在，返回空数据');
    }
    
    const totalCount = pools.length > 0 ? await enhancedService.prisma.cryptoWatchPool.count({
      where: {
        poolType: 'emerging',
        isActive: true
      }
    }) : 0;
    
    res.json({
      success: true,
      message: '新兴大波动币池获取成功',
      data: {
        pools,
        pagination: {
          total: totalCount,
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: parseInt(offset) + pools.length < totalCount
        }
      }
    });
    
  } catch (error) {
    logger.error('获取新兴大波动币池失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取扩展资产数据
 */
export const getExtendedAssetData = async (req, res) => {
  try {
    const { 
      symbols, 
      limit = 100, 
      sortBy = 'mcapUsd', 
      order = 'desc',
      minVolatility,
      minRelativeVolume 
    } = req.query;
    
    // 构建查询条件
    let whereClause = {
      asOf: {
        gte: new Date(Date.now() - 30 * 60 * 1000) // 最近30分钟
      }
    };
    
    if (symbols) {
      const symbolList = symbols.split(',').map(s => s.trim().toUpperCase());
      whereClause.symbol = { in: symbolList };
    }
    
    if (minVolatility) {
      whereClause.hiLoRangePct = { gte: parseFloat(minVolatility) };
    }
    
    // 排序配置
    const orderBy = {};
    orderBy[sortBy] = order;
    
    // 检查是否有扩展表
    let assets = [];
    try {
      assets = await enhancedService.prisma.factCryptoAssetIntradayExtended.findMany({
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
          anomalyFlag: true,
          asOf: true
        }
      });
    } catch (error) {
      // 如果扩展表不存在，使用原始表
      logger.warn('扩展表不存在，使用原始表');
      assets = await enhancedService.prisma.factCryptoAssetIntraday.findMany({
        where: {
          symbol: whereClause.symbol,
          asOf: whereClause.asOf
        },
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
          asOf: true
        }
      });
    }
    
    res.json({
      success: true,
      message: '扩展资产数据获取成功',
      data: {
        assets,
        filters: {
          symbols: symbols || 'all',
          sortBy,
          order,
          minVolatility: minVolatility || 'none',
          minRelativeVolume: minRelativeVolume || 'none'
        },
        count: assets.length
      }
    });
    
  } catch (error) {
    logger.error('获取扩展资产数据失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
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
      limit = 20,
      timeWindow = 2 
    } = req.query;
    
    const timeThreshold = new Date(Date.now() - parseInt(timeWindow) * 60 * 60 * 1000);
    
    // 检查是否有扩展表
    let assets = [];
    try {
      assets = await enhancedService.prisma.factCryptoAssetIntradayExtended.findMany({
        where: {
          OR: [
            { hiLoRangePct: { gte: parseFloat(minVolatility) } },
            { relativeVolume: { gte: parseFloat(minRelativeVolume) } }
          ],
          asOf: { gte: timeThreshold }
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
          liquidityScore: true,
          anomalyFlag: true,
          asOf: true
        }
      });
    } catch (error) {
      logger.warn('扩展表不存在，返回空异动数据');
    }
    
    res.json({
      success: true,
      message: '异动币种获取成功',
      data: {
        assets,
        filters: {
          minVolatility: parseFloat(minVolatility),
          minRelativeVolume: parseFloat(minRelativeVolume),
          timeWindow: `${timeWindow}小时`
        },
        count: assets.length
      }
    });
    
  } catch (error) {
    logger.error('获取异动币种失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取增强数据统计
 */
export const getEnhancedStats = async (req, res) => {
  try {
    const stats = {
      timestamp: new Date().toISOString()
    };
    
    // 获取池统计
    try {
      const poolStats = await enhancedService.prisma.cryptoWatchPool.groupBy({
        by: ['poolType', 'isActive'],
        _count: { symbol: true }
      });
      
      stats.pools = poolStats.reduce((acc, p) => {
        const key = `${p.poolType}_${p.isActive ? 'active' : 'inactive'}`;
        acc[key] = p._count.symbol;
        return acc;
      }, {});
    } catch (error) {
      stats.pools = { message: '币池表不存在' };
    }
    
    // 获取资产统计
    try {
      const assetStats = await enhancedService.prisma.factCryptoAssetIntradayExtended.aggregate({
        _count: { symbol: true },
        _max: { asOf: true }
      });
      
      stats.assets = {
        total: assetStats._count.symbol,
        lastUpdate: assetStats._max.asOf
      };
    } catch (error) {
      // 使用原始表
      const assetStats = await enhancedService.prisma.factCryptoAssetIntraday.aggregate({
        _count: { symbol: true },
        _max: { asOf: true }
      });
      
      stats.assets = {
        total: assetStats._count.symbol,
        lastUpdate: assetStats._max.asOf,
        note: '使用原始表数据'
      };
    }
    
    // 获取市场总览统计
    try {
      const overviewStats = await enhancedService.prisma.factCryptoMarketOverview.findFirst({
        orderBy: { asOf: 'desc' }
      });
      
      stats.marketOverview = overviewStats ? {
        lastUpdate: overviewStats.asOf,
        totalMcap: overviewStats.totalMcapUsd,
        totalVolume: overviewStats.totalVolume24hUsd,
        btcDominance: overviewStats.btcDominance,
        breadthUp: overviewStats.breadthUpPct
      } : null;
    } catch (error) {
      stats.marketOverview = { message: '市场总览表不存在' };
    }
    
    res.json({
      success: true,
      message: '增强数据统计获取成功',
      data: stats
    });
    
  } catch (error) {
    logger.error('获取增强数据统计失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};




