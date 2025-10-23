#!/usr/bin/env node

/**
 * 独立的数字货币数据抓取服务
 * 端口: 8092
 * 功能: 提供数据抓取API接口，独立于主后端服务
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import dotenv from 'dotenv';
import EnhancedCryptoService from './EnhancedCryptoService.js';
import logger from './logger.js';

// 加载环境变量
dotenv.config();

const app = express();
const PORT = process.env.SERVICE_PORT || 8092;
const HOST = process.env.SERVICE_HOST || '0.0.0.0';

// 创建增强数据服务实例
const enhancedService = new EnhancedCryptoService();

// 中间件配置
app.use(helmet());
app.use(compression());
app.use(cors({
  origin: ['http://localhost:8084', 'http://162.0.231.96:8084'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Crypto Data Collection Service',
    port: PORT,
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// 数据抓取API路由
const apiRouter = express.Router();

/**
 * 获取增强市场概览
 */
apiRouter.get('/overview', async (req, res) => {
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
});

/**
 * 获取币池状态
 */
apiRouter.get('/pools/status', async (req, res) => {
  try {
    const poolStatus = await enhancedService.getPoolStatus();
    
    res.json({
      success: true,
      message: '币池状态获取成功',
      data: poolStatus
    });
  } catch (error) {
    logger.error('获取币池状态失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

/**
 * 获取热门200币池
 */
apiRouter.get('/pools/hot200', async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const hot200Pool = await enhancedService.getHot200Pool(parseInt(limit), parseInt(offset));
    
    res.json({
      success: true,
      message: '热门200币池获取成功',
      data: hot200Pool
    });
  } catch (error) {
    logger.error('获取热门200币池失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

/**
 * 获取新兴大波动币池
 */
apiRouter.get('/pools/emerging', async (req, res) => {
  try {
    const { limit = 30, offset = 0 } = req.query;
    const emergingPool = await enhancedService.getEmergingPool(parseInt(limit), parseInt(offset));
    
    res.json({
      success: true,
      message: '新兴大波动币池获取成功',
      data: emergingPool
    });
  } catch (error) {
    logger.error('获取新兴大波动币池失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

/**
 * 手动触发数据收集
 */
apiRouter.post('/collect', async (req, res) => {
  try {
    logger.info('🎯 收到手动触发数据收集请求');
    
    const result = await enhancedService.executeEnhancedCollection();
    
    if (result.success) {
      res.json({
        success: true,
        message: '数据收集已完成',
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
        message: '数据收集失败',
        error: result.error
      });
    }
  } catch (error) {
    logger.error('手动触发数据收集失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

/**
 * 获取服务统计信息
 */
apiRouter.get('/stats', async (req, res) => {
  try {
    const stats = await enhancedService.getServiceStats();
    
    res.json({
      success: true,
      message: '服务统计获取成功',
      data: stats
    });
  } catch (error) {
    logger.error('获取服务统计失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 挂载API路由
app.use('/api/crypto', apiRouter);

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
    service: 'Crypto Data Collection Service'
  });
});

// 错误处理
app.use((error, req, res, next) => {
  logger.error('服务器错误:', error);
  res.status(500).json({
    success: false,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? error.message : '内部错误',
    timestamp: new Date().toISOString()
  });
});

// 启动服务器
const server = app.listen(PORT, HOST, () => {
  logger.info(`🚀 数字货币数据抓取服务已启动`);
  logger.info(`📡 服务地址: http://${HOST}:${PORT}`);
  logger.info(`🔍 健康检查: http://${HOST}:${PORT}/health`);
  logger.info(`📊 API文档: http://${HOST}:${PORT}/api/crypto`);
  logger.info(`🌐 环境: ${process.env.NODE_ENV || 'development'}`);
});

// 优雅关闭
process.on('SIGTERM', () => {
  logger.info('🛑 收到 SIGTERM 信号，开始优雅关闭...');
  server.close(() => {
    logger.info('✅ 数字货币数据抓取服务已关闭');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('🛑 收到 SIGINT 信号，开始优雅关闭...');
  server.close(() => {
    logger.info('✅ 数字货币数据抓取服务已关闭');
    process.exit(0);
  });
});

export default app;
