/**
 * API路由
 */

import express from 'express';
import {
  getMarketOverview,
  getSectorRankings,
  getAssetRankings,
  getPoolStatus,
  getKlineData,
  getTechnicalIndicators,
  getHealthStatus,
  getVolatileAssets,
  getDataStats
} from '../controllers/apiController.js';

const router = express.Router();

/**
 * @route GET /api/overview
 * @desc 获取市场概览
 */
router.get('/overview', getMarketOverview);

/**
 * @route GET /api/sectors/rankings
 * @desc 获取板块排行
 * @query {string} metric - 排序指标
 * @query {number} limit - 返回数量
 */
router.get('/sectors/rankings', getSectorRankings);

/**
 * @route GET /api/assets/rankings
 * @desc 获取资产排行
 * @query {string} metric - 排序指标
 * @query {number} limit - 返回数量
 */
router.get('/assets/rankings', getAssetRankings);

/**
 * @route GET /api/pools
 * @desc 获取币池状态
 * @query {string} poolType - 池类型 (hot200, emerging)
 */
router.get('/pools', getPoolStatus);

/**
 * @route GET /api/klines/:symbol
 * @desc 获取K线数据
 * @param {string} symbol - 币种符号
 * @query {string} interval - 时间间隔 (1m, 5m, 1h, 1d)
 * @query {number} limit - 返回数量
 */
router.get('/klines/:symbol', getKlineData);

/**
 * @route GET /api/indicators/:symbol
 * @desc 获取技术指标
 * @param {string} symbol - 币种符号
 * @query {string} interval - 时间间隔 (1h, 1d)
 * @query {number} limit - 返回数量
 */
router.get('/indicators/:symbol', getTechnicalIndicators);

/**
 * @route GET /api/volatile
 * @desc 获取异动币种
 * @query {number} minVolatility - 最小波动率
 * @query {number} minRelativeVolume - 最小相对成交量
 * @query {number} limit - 返回数量
 */
router.get('/volatile', getVolatileAssets);

/**
 * @route GET /api/stats
 * @desc 获取数据统计
 */
router.get('/stats', getDataStats);

/**
 * @route GET /api/health
 * @desc 获取健康状态
 */
router.get('/health', getHealthStatus);

export default router;
