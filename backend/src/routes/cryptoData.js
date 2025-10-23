/**
 * 数字货币数据API路由
 */

import express from 'express';
import {
  getMarketOverview,
  getSectorRankings,
  getAssetRankings,
  getSectorDetail,
  getSectorList,
  getHealthStatus,
  triggerDataCollection
} from '../controllers/cryptoDataController.js';

const router = express.Router();

/**
 * @route GET /api/v1/crypto/overview
 * @desc 获取市场概览
 * @access Public
 */
router.get('/overview', getMarketOverview);

/**
 * @route GET /api/v1/crypto/sectors/rankings
 * @desc 获取板块排行榜
 * @query {string} metric - 排序指标 (return_24h_capw, return_24h_eqw, turnover_24h_usd, flow_proxy_pct)
 * @query {number} limit - 返回数量限制 (默认20)
 * @query {string} order - 排序方向 (asc, desc, 默认desc)
 * @access Public
 */
router.get('/sectors/rankings', getSectorRankings);

/**
 * @route GET /api/v1/crypto/assets/rankings
 * @desc 获取资产排行榜
 * @query {string} metric - 排序指标 (chg_24h_pct, volume_24h_usd, mcap_usd)
 * @query {number} limit - 返回数量限制 (默认50)
 * @query {string} order - 排序方向 (asc, desc, 默认desc)
 * @query {number} min_mcap - 最小市值过滤 (默认50000000)
 * @query {number} min_volume - 最小成交量过滤 (默认2000000)
 * @access Public
 */
router.get('/assets/rankings', getAssetRankings);

/**
 * @route GET /api/v1/crypto/sectors
 * @desc 获取板块列表
 * @query {boolean} parent_only - 仅返回一级板块 (默认false)
 * @access Public
 */
router.get('/sectors', getSectorList);

/**
 * @route GET /api/v1/crypto/sectors/:sectorId
 * @desc 获取板块详情
 * @param {string} sectorId - 板块ID
 * @query {string} timeframe - 时间范围 (1h, 24h, 7d, 默认24h)
 * @query {number} limit - 历史数据点数量限制 (默认100)
 * @access Public
 */
router.get('/sectors/:sectorId', getSectorDetail);

/**
 * @route GET /api/v1/crypto/health
 * @desc 获取系统健康状态
 * @access Public
 */
router.get('/health', getHealthStatus);

/**
 * @route POST /api/v1/crypto/collect
 * @desc 手动触发数据收集
 * @access Private (需要认证)
 */
router.post('/collect', triggerDataCollection);

export default router;

