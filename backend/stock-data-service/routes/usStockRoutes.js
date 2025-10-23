/**
 * 美股数据API路由
 * 定义所有美股相关的HTTP端点
 */

import express from 'express';
import UsStockController from '../controllers/usStockController.js';

const router = express.Router();
const controller = new UsStockController();

// ========== 市场总览相关 ==========

/**
 * @route GET /api/us-stock/overview
 * @desc 获取美股市场总览数据
 * @access Public
 */
router.get('/overview', async (req, res) => {
  await controller.getMarketOverview(req, res);
});

// ========== 个股数据相关 ==========

/**
 * @route GET /api/us-stock/snapshot/:symbol
 * @desc 获取个股快照数据
 * @param {string} symbol - 股票代码 (如: AAPL)
 * @access Public
 */
router.get('/snapshot/:symbol', async (req, res) => {
  await controller.getStockSnapshot(req, res);
});

/**
 * @route GET /api/us-stock/kline/:symbol
 * @desc 获取个股K线数据
 * @param {string} symbol - 股票代码
 * @query {string} interval - K线周期 (5m, 1h, 1d)
 * @query {number} limit - 返回数量限制
 * @access Public
 */
router.get('/kline/:symbol', async (req, res) => {
  await controller.getKlineData(req, res);
});

/**
 * @route GET /api/us-stock/technicals/:symbol
 * @desc 获取个股技术指标
 * @param {string} symbol - 股票代码
 * @query {string} interval - 时间周期
 * @access Public
 */
router.get('/technicals/:symbol', async (req, res) => {
  await controller.getTechnicals(req, res);
});

// ========== 榜单数据相关 ==========

/**
 * @route GET /api/us-stock/rankings/hot
 * @desc 获取热门股票榜单
 * @query {number} limit - 返回数量限制
 * @access Public
 */
router.get('/rankings/hot', async (req, res) => {
  await controller.getHotStocks(req, res);
});

/**
 * @route GET /api/us-stock/rankings/gainers-losers
 * @desc 获取涨跌幅榜单
 * @query {number} limit - 返回数量限制
 * @access Public
 */
router.get('/rankings/gainers-losers', async (req, res) => {
  await controller.getGainersLosers(req, res);
});

// ========== 板块数据相关 ==========

/**
 * @route GET /api/us-stock/sectors/rankings
 * @desc 获取板块榜单 (收益率 + 资金流)
 * @access Public
 */
router.get('/sectors/rankings', async (req, res) => {
  await controller.getSectorRankings(req, res);
});

// ========== 数据收集相关 ==========

/**
 * @route POST /api/us-stock/collect
 * @desc 手动触发数据收集
 * @body {string} type - 收集类型 (all, market, stocks)
 * @access Public
 */
router.post('/collect', async (req, res) => {
  await controller.triggerDataCollection(req, res);
});

// ========== 系统管理相关 ==========

/**
 * @route GET /api/us-stock/health
 * @desc 获取服务健康状态
 * @access Public
 */
router.get('/health', async (req, res) => {
  await controller.getHealthStatus(req, res);
});

/**
 * @route GET /api/us-stock/cache/stats
 * @desc 获取缓存统计信息
 * @access Public
 */
router.get('/cache/stats', async (req, res) => {
  await controller.getCacheStats(req, res);
});

/**
 * @route DELETE /api/us-stock/cache
 * @desc 清除缓存
 * @query {string} pattern - 缓存键模式
 * @access Public
 */
router.delete('/cache', async (req, res) => {
  await controller.clearCache(req, res);
});

// ========== 错误处理中间件 ==========

router.use((error, req, res, next) => {
  console.error('美股API路由错误:', error);
  
  res.status(500).json({
    success: false,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? error.message : '请联系管理员'
  });
});

export default router;
