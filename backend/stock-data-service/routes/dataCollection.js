/**
 * 数据收集管理路由
 * 提供数据收集调度器的管理接口
 */

import express from 'express';
import DataCollectionController from '../controllers/DataCollectionController.js';

const router = express.Router();

// 注意: 控制器实例将在启动时注入
let dataCollectionController = null;

// 设置控制器实例
export function setDataCollectionController(controller) {
  dataCollectionController = controller;
}

// 中间件: 检查控制器是否已初始化
const checkController = (req, res, next) => {
  if (!dataCollectionController) {
    return res.status(503).json({
      success: false,
      error: '数据收集服务未初始化'
    });
  }
  next();
};

/**
 * @route GET /api/data-collection/statistics
 * @desc 获取数据收集统计信息
 */
router.get('/statistics', checkController, async (req, res) => {
  await dataCollectionController.getStatistics(req, res);
});

/**
 * @route POST /api/data-collection/trigger
 * @desc 手动触发数据收集
 */
router.post('/trigger', checkController, async (req, res) => {
  await dataCollectionController.triggerCollection(req, res);
});

/**
 * @route GET /api/data-collection/status
 * @desc 获取调度器状态
 */
router.get('/status', checkController, async (req, res) => {
  await dataCollectionController.getSchedulerStatus(req, res);
});

/**
 * @route GET /api/data-collection/markets
 * @desc 获取市场配置
 */
router.get('/markets', checkController, async (req, res) => {
  await dataCollectionController.getMarketConfig(req, res);
});

/**
 * @route PUT /api/data-collection/markets/:marketCode
 * @desc 更新市场配置
 */
router.put('/markets/:marketCode', checkController, async (req, res) => {
  await dataCollectionController.updateMarketConfig(req, res);
});

/**
 * @route POST /api/data-collection/markets/:marketCode/toggle
 * @desc 启用/禁用市场
 */
router.post('/markets/:marketCode/toggle', checkController, async (req, res) => {
  await dataCollectionController.toggleMarket(req, res);
});

/**
 * @route GET /api/data-collection/health
 * @desc 健康检查
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: '数据收集服务运行正常',
    timestamp: new Date().toISOString(),
    controllerReady: !!dataCollectionController
  });
});

export default router;
