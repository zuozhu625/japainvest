/**
 * 数字货币数据API控制器
 * 提供板块涨跌幅、资产排行、市场概览等接口
 */

import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import logger from '../utils/logger.js';

const prisma = new PrismaClient();
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || '',
  retryDelayOnFailover: 100,
  maxRetriesPerRequest: 3
});

/**
 * 获取市场概览
 */
export const getMarketOverview = async (req, res) => {
  try {
    // 优先从Redis缓存获取
    const cached = await redis.get('crypto:overview:now');
    
    if (cached) {
      const data = JSON.parse(cached);
      return res.json({
        success: true,
        data: data,
        source: 'cache',
        timestamp: new Date().toISOString()
      });
    }
    
    // 缓存未命中，从数据库获取最新数据
    const latestAssetData = await prisma.fact_crypto_asset_intraday.findMany({
      orderBy: { as_of: 'desc' },
      take: 1,
      distinct: ['as_of']
    });
    
    if (latestAssetData.length === 0) {
      return res.status(404).json({
        success: false,
        message: '暂无市场数据'
      });
    }
    
    const latestTime = latestAssetData[0].as_of;
    
    const allAssets = await prisma.fact_crypto_asset_intraday.findMany({
      where: { as_of: latestTime }
    });
    
    const totalMcap = allAssets.reduce((sum, asset) => sum + (asset.mcap_usd || 0), 0);
    const totalVolume = allAssets.reduce((sum, asset) => sum + (asset.volume_24h_usd || 0), 0);
    
    const btcData = allAssets.find(asset => asset.symbol === 'BTC');
    const ethData = allAssets.find(asset => asset.symbol === 'ETH');
    
    const overview = {
      total_mcap_usd: totalMcap,
      total_volume_24h_usd: totalVolume,
      btc_dominance: btcData?.dominance_pct || 0,
      eth_dominance: ethData?.dominance_pct || 0,
      stablecoin_supply_total: 0,
      ex_netflow_total: 0,
      last_update_ts: latestTime.toISOString(),
      asset_count: allAssets.length
    };
    
    // 缓存5分钟
    await redis.setex('crypto:overview:now', 300, JSON.stringify(overview));
    
    res.json({
      success: true,
      data: overview,
      source: 'database',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('获取市场概览失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取板块排行榜
 */
export const getSectorRankings = async (req, res) => {
  try {
    const { 
      metric = 'return_24h_capw', 
      limit = 20, 
      order = 'desc' 
    } = req.query;
    
    // 验证参数
    const validMetrics = ['return_1h_capw', 'return_24h_capw', 'return_7d_capw', 
                         'return_1h_eqw', 'return_24h_eqw', 'return_7d_eqw', 
                         'turnover_24h_usd', 'flow_proxy_pct'];
    
    if (!validMetrics.includes(metric)) {
      return res.status(400).json({
        success: false,
        message: `无效的指标参数。支持的指标: ${validMetrics.join(', ')}`
      });
    }
    
    const cacheKey = `crypto:sector:top:${metric}`;
    
    // 尝试从缓存获取
    const cached = await redis.get(cacheKey);
    if (cached) {
      const data = JSON.parse(cached);
      return res.json({
        success: true,
        data: data.slice(0, parseInt(limit)),
        metric: metric,
        source: 'cache',
        timestamp: new Date().toISOString()
      });
    }
    
    // 从数据库获取最新板块数据
    const latestSectorData = await prisma.fact_crypto_sector_intraday.findMany({
      orderBy: { as_of: 'desc' },
      take: 1,
      distinct: ['as_of']
    });
    
    if (latestSectorData.length === 0) {
      return res.status(404).json({
        success: false,
        message: '暂无板块数据'
      });
    }
    
    const latestTime = latestSectorData[0].as_of;
    
    const sectorData = await prisma.fact_crypto_sector_intraday.findMany({
      where: { as_of: latestTime },
      include: {
        dim_crypto_sector: true
      },
      orderBy: { [metric]: order }
    });
    
    const rankings = sectorData.map(sector => ({
      sector_id: sector.sector_id,
      sector_name: sector.dim_crypto_sector.sector_name,
      parent_sector: sector.dim_crypto_sector.parent_sector_id,
      return_1h_capw: sector.return_1h_capw,
      return_24h_capw: sector.return_24h_capw,
      return_7d_capw: sector.return_7d_capw,
      return_1h_eqw: sector.return_1h_eqw,
      return_24h_eqw: sector.return_24h_eqw,
      return_7d_eqw: sector.return_7d_eqw,
      turnover_24h_usd: sector.turnover_24h_usd,
      flow_proxy_pct: sector.flow_proxy_pct,
      sample_size: sector.sample_size,
      last_update: latestTime
    }));
    
    // 缓存10分钟
    await redis.setex(cacheKey, 600, JSON.stringify(rankings));
    
    res.json({
      success: true,
      data: rankings.slice(0, parseInt(limit)),
      metric: metric,
      total_sectors: rankings.length,
      source: 'database',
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
      metric = 'chg_24h_pct', 
      limit = 50, 
      order = 'desc',
      min_mcap = 50000000,
      min_volume = 2000000
    } = req.query;
    
    const validMetrics = ['chg_1h_pct', 'chg_24h_pct', 'chg_7d_pct', 'volume_24h_usd', 'mcap_usd'];
    
    if (!validMetrics.includes(metric)) {
      return res.status(400).json({
        success: false,
        message: `无效的指标参数。支持的指标: ${validMetrics.join(', ')}`
      });
    }
    
    const cacheKey = `crypto:asset:top:${metric}_${order}_${limit}`;
    
    // 尝试从缓存获取
    const cached = await redis.get(cacheKey);
    if (cached) {
      const data = JSON.parse(cached);
      return res.json({
        success: true,
        data: data,
        metric: metric,
        source: 'cache',
        timestamp: new Date().toISOString()
      });
    }
    
    // 从数据库获取最新资产数据
    const latestAssetData = await prisma.fact_crypto_asset_intraday.findMany({
      orderBy: { as_of: 'desc' },
      take: 1,
      distinct: ['as_of']
    });
    
    if (latestAssetData.length === 0) {
      return res.status(404).json({
        success: false,
        message: '暂无资产数据'
      });
    }
    
    const latestTime = latestAssetData[0].as_of;
    
    const assetData = await prisma.fact_crypto_asset_intraday.findMany({
      where: { 
        as_of: latestTime,
        mcap_usd: { gte: parseFloat(min_mcap) },
        volume_24h_usd: { gte: parseFloat(min_volume) }
      },
      orderBy: { [metric]: order },
      take: parseInt(limit)
    });
    
    const rankings = assetData.map(asset => ({
      symbol: asset.symbol,
      price_usd: asset.price_usd,
      mcap_usd: asset.mcap_usd,
      volume_24h_usd: asset.volume_24h_usd,
      chg_1h_pct: asset.chg_1h_pct,
      chg_24h_pct: asset.chg_24h_pct,
      chg_7d_pct: asset.chg_7d_pct,
      dominance_pct: asset.dominance_pct,
      last_update: latestTime
    }));
    
    // 缓存10分钟
    await redis.setex(cacheKey, 600, JSON.stringify(rankings));
    
    res.json({
      success: true,
      data: rankings,
      metric: metric,
      filters: {
        min_mcap: parseFloat(min_mcap),
        min_volume: parseFloat(min_volume)
      },
      source: 'database',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('获取资产排行失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取板块详情
 */
export const getSectorDetail = async (req, res) => {
  try {
    const { sectorId } = req.params;
    const { timeframe = '24h', limit = 100 } = req.query;
    
    // 验证板块是否存在
    const sector = await prisma.dim_crypto_sector.findUnique({
      where: { sector_id: sectorId }
    });
    
    if (!sector) {
      return res.status(404).json({
        success: false,
        message: '板块不存在'
      });
    }
    
    // 计算时间范围
    let timeRange;
    switch (timeframe) {
      case '1h':
        timeRange = new Date(Date.now() - 60 * 60 * 1000);
        break;
      case '24h':
        timeRange = new Date(Date.now() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        timeRange = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        break;
      default:
        timeRange = new Date(Date.now() - 24 * 60 * 60 * 1000);
    }
    
    // 获取板块历史数据
    const sectorHistory = await prisma.fact_crypto_sector_intraday.findMany({
      where: {
        sector_id: sectorId,
        as_of: { gte: timeRange }
      },
      orderBy: { as_of: 'asc' },
      take: parseInt(limit)
    });
    
    // 获取板块资产列表
    const sectorAssets = await prisma.map_asset_sector.findMany({
      where: { sector_id: sectorId },
      include: {
        dim_crypto_asset: true
      }
    });
    
    // 获取最新的资产数据
    const latestAssetData = await prisma.fact_crypto_asset_intraday.findMany({
      where: {
        symbol: { in: sectorAssets.map(a => a.symbol) }
      },
      orderBy: { as_of: 'desc' },
      distinct: ['symbol']
    });
    
    const assetDetails = latestAssetData.map(asset => {
      const mapping = sectorAssets.find(a => a.symbol === asset.symbol);
      return {
        symbol: asset.symbol,
        name: mapping?.dim_crypto_asset?.name || asset.symbol,
        price_usd: asset.price_usd,
        mcap_usd: asset.mcap_usd,
        volume_24h_usd: asset.volume_24h_usd,
        chg_24h_pct: asset.chg_24h_pct,
        weight_rule: mapping?.weight_rule || 'cap_weight'
      };
    });
    
    res.json({
      success: true,
      data: {
        sector_info: {
          sector_id: sector.sector_id,
          sector_name: sector.sector_name,
          parent_sector_id: sector.parent_sector_id,
          description: sector.description
        },
        performance_history: sectorHistory.map(h => ({
          timestamp: h.as_of,
          return_1h_capw: h.return_1h_capw,
          return_24h_capw: h.return_24h_capw,
          return_7d_capw: h.return_7d_capw,
          return_1h_eqw: h.return_1h_eqw,
          return_24h_eqw: h.return_24h_eqw,
          return_7d_eqw: h.return_7d_eqw,
          turnover_24h_usd: h.turnover_24h_usd,
          flow_proxy_pct: h.flow_proxy_pct,
          sample_size: h.sample_size
        })),
        assets: assetDetails.sort((a, b) => (b.mcap_usd || 0) - (a.mcap_usd || 0)),
        summary: {
          total_assets: assetDetails.length,
          total_mcap: assetDetails.reduce((sum, a) => sum + (a.mcap_usd || 0), 0),
          total_volume: assetDetails.reduce((sum, a) => sum + (a.volume_24h_usd || 0), 0),
          avg_return_24h: assetDetails.reduce((sum, a) => sum + (a.chg_24h_pct || 0), 0) / assetDetails.length
        }
      },
      timeframe: timeframe,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('获取板块详情失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取板块列表
 */
export const getSectorList = async (req, res) => {
  try {
    const { parent_only = false } = req.query;
    
    const whereClause = {
      is_active: true
    };
    
    if (parent_only === 'true') {
      whereClause.parent_sector_id = null;
    }
    
    const sectors = await prisma.dim_crypto_sector.findMany({
      where: whereClause,
      orderBy: { sort_order: 'asc' },
      include: {
        _count: {
          select: {
            map_asset_sector: true
          }
        }
      }
    });
    
    const sectorList = sectors.map(sector => ({
      sector_id: sector.sector_id,
      sector_name: sector.sector_name,
      parent_sector_id: sector.parent_sector_id,
      description: sector.description,
      asset_count: sector._count.map_asset_sector,
      sort_order: sector.sort_order
    }));
    
    res.json({
      success: true,
      data: sectorList,
      total: sectorList.length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('获取板块列表失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

/**
 * 获取系统健康状态
 */
export const getHealthStatus = async (req, res) => {
  try {
    // 检查Redis连接
    const redisHealth = await redis.get('crypto:last_ok_ts');
    
    // 检查最新数据时间
    const latestData = await prisma.fact_crypto_asset_intraday.findFirst({
      orderBy: { as_of: 'desc' }
    });
    
    const now = new Date();
    const dataAge = latestData ? (now - latestData.as_of) / 1000 / 60 : null; // 分钟
    
    // 检查数据完整性
    const assetCount = latestData ? await prisma.fact_crypto_asset_intraday.count({
      where: { as_of: latestData.as_of }
    }) : 0;
    
    const sectorCount = latestData ? await prisma.fact_crypto_sector_intraday.count({
      where: { as_of: latestData.as_of }
    }) : 0;
    
    const isHealthy = dataAge !== null && dataAge < 30 && assetCount > 50 && sectorCount > 10;
    
    const healthStatus = {
      status: isHealthy ? 'healthy' : 'unhealthy',
      last_data_update: latestData?.as_of || null,
      data_age_minutes: dataAge,
      asset_count: assetCount,
      sector_count: sectorCount,
      redis_connected: redisHealth !== null,
      database_connected: true,
      checks: {
        data_freshness: dataAge !== null && dataAge < 30,
        asset_coverage: assetCount > 50,
        sector_coverage: sectorCount > 10,
        redis_cache: redisHealth !== null
      },
      timestamp: now.toISOString()
    };
    
    const statusCode = isHealthy ? 200 : 503;
    
    res.status(statusCode).json({
      success: isHealthy,
      data: healthStatus
    });
    
  } catch (error) {
    logger.error('健康检查失败:', error);
    res.status(503).json({
      success: false,
      data: {
        status: 'error',
        error: error.message,
        timestamp: new Date().toISOString()
      }
    });
  }
};

/**
 * 手动触发数据收集
 */
export const triggerDataCollection = async (req, res) => {
  try {
    // 这里需要引入CryptoDataService实例
    // 为了简化，返回一个提示信息
    res.json({
      success: true,
      message: '数据收集任务已触发',
      note: '实际实现需要集成CryptoDataService实例',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('触发数据收集失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
};

