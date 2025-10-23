/**
 * 新闻智能体 API 路由
 * 提供调度器管理和监控接口
 */

import express from 'express';
import { getSchedulerInstance } from '../services/news-scheduler.service.js';
import { CryptoNewsAgent } from '../agents/crypto-news-agent.js';
import { logger } from '../../src/utils/logger.js';

const router = express.Router();

/**
 * GET /news-agent/status
 * 获取调度器状态
 */
router.get('/status', (req, res) => {
  try {
    const scheduler = getSchedulerInstance();
    const status = scheduler.getStatus();
    
    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    logger.error('获取状态失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /news-agent/stats
 * 获取统计信息
 */
router.get('/stats', (req, res) => {
  try {
    const scheduler = getSchedulerInstance();
    const stats = scheduler.getStats();
    
    res.json({
      success: true,
      data: stats || { message: '暂无统计数据' }
    });
  } catch (error) {
    logger.error('获取统计失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /news-agent/start
 * 启动调度器
 */
router.post('/start', (req, res) => {
  try {
    const scheduler = getSchedulerInstance();
    scheduler.start();
    
    res.json({
      success: true,
      message: '调度器已启动',
      data: scheduler.getStatus()
    });
  } catch (error) {
    logger.error('启动调度器失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /news-agent/stop
 * 停止调度器
 */
router.post('/stop', (req, res) => {
  try {
    const scheduler = getSchedulerInstance();
    scheduler.stop();
    
    res.json({
      success: true,
      message: '调度器已停止'
    });
  } catch (error) {
    logger.error('停止调度器失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /news-agent/trigger
 * 手动触发一次任务
 */
router.post('/trigger', async (req, res) => {
  try {
    const scheduler = getSchedulerInstance();
    
    // 异步执行，立即返回
    scheduler.triggerManually().catch(error => {
      logger.error('手动触发任务失败:', error);
    });
    
    res.json({
      success: true,
      message: '任务已触发，正在后台执行'
    });
  } catch (error) {
    logger.error('触发任务失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /news-agent/test
 * 测试单个新闻处理（不入库）
 */
router.post('/test', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL 参数是必需的'
      });
    }

    const agent = new CryptoNewsAgent();
    
    // 测试抓取和清洗
    const html = await agent.fetchArticleContent(url);
    const cleaned = agent.cleanArticleContent(html, {
      title: '测试文章',
      link: url,
      rssDescription: ''
    });
    
    res.json({
      success: true,
      data: {
        url,
        cleaned: {
          title: cleaned.title,
          textLength: cleaned.text.length,
          status: cleaned.status,
          preview: cleaned.text.substring(0, 500) + '...'
        }
      }
    });
  } catch (error) {
    logger.error('测试失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /news-agent/health
 * 健康检查
 */
router.get('/health', (req, res) => {
  try {
    const scheduler = getSchedulerInstance();
    const status = scheduler.getStatus();
    
    res.json({
      success: true,
      healthy: true,
      scheduler: {
        active: status.jobActive,
        running: status.isRunning,
        lastRun: status.lastRun,
        nextRun: status.nextRun
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      healthy: false,
      error: error.message
    });
  }
});

export default router;
