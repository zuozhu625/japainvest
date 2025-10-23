/**
 * 增强版数字货币数据路由
 */

import express from 'express';
import {
  getEnhancedOverview,
  getPoolStatus,
  triggerEnhancedCollection,
  getHot200Pool,
  getEmergingPool,
  getExtendedAssetData,
  getVolatileAssets,
  getEnhancedStats
} from '../controllers/enhancedCryptoController.js';

const router = express.Router();

/**
 * @route GET /api/enhanced/overview
 * @desc 获取增强市场概览
 */
router.get('/overview', getEnhancedOverview);

/**
 * @route GET /api/enhanced/pools/status
 * @desc 获取币池状态
 */
router.get('/pools/status', getPoolStatus);

/**
 * @route GET /api/enhanced/pools/hot200
 * @desc 获取热门200币池详情
 * @query {number} limit - 返回数量 (默认50)
 * @query {number} offset - 偏移量 (默认0)
 */
router.get('/pools/hot200', getHot200Pool);

/**
 * @route GET /api/enhanced/pools/emerging
 * @desc 获取新兴大波动币池详情
 * @query {number} limit - 返回数量 (默认30)
 * @query {number} offset - 偏移量 (默认0)
 */
router.get('/pools/emerging', getEmergingPool);

/**
 * @route GET /api/enhanced/assets
 * @desc 获取扩展资产数据
 * @query {string} symbols - 币种符号列表 (逗号分隔)
 * @query {number} limit - 返回数量 (默认100)
 * @query {string} sortBy - 排序字段 (默认mcapUsd)
 * @query {string} order - 排序方向 (asc/desc, 默认desc)
 * @query {number} minVolatility - 最小波动率
 * @query {number} minRelativeVolume - 最小相对成交量
 */
router.get('/assets', getExtendedAssetData);

/**
 * @route GET /api/enhanced/volatile
 * @desc 获取异动币种
 * @query {number} minVolatility - 最小波动率 (默认10)
 * @query {number} minRelativeVolume - 最小相对成交量 (默认2)
 * @query {number} limit - 返回数量 (默认20)
 * @query {number} timeWindow - 时间窗口小时数 (默认2)
 */
router.get('/volatile', getVolatileAssets);

/**
 * @route GET /api/enhanced/stats
 * @desc 获取增强数据统计
 */
router.get('/stats', getEnhancedStats);

/**
 * @route POST /api/enhanced/collect
 * @desc 手动触发增强数据收集
 */
router.post('/collect', triggerEnhancedCollection);

export default router;




