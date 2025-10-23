/**
 * 美股数据API服务器启动器
 * 功能: 启动HTTP API服务，提供RESTful接口
 * 用途: 独立进程运行，为前端和其他服务提供美股数据API
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import usStockRoutes from './routes/usStockRoutes.js';
import multiMarketRoutes from './routes/multiMarketRoutes.js';
import dataCollectionRoutes, { setDataCollectionController } from './routes/dataCollection.js';
import DataCollectionScheduler from './services/DataCollectionScheduler.js';
import DataCollectionController from './controllers/DataCollectionController.js';
import logger from './logger.js';

// 加载环境变量
dotenv.config();

const app = express();
const PORT = process.env.PORT || process.env.STOCK_DATA_SERVICE_PORT || 8094;
const HOST = process.env.STOCK_DATA_SERVICE_HOST || '0.0.0.0';

// ========== 中间件配置 ==========

// 安全中间件
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// CORS配置
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true
}));

// 压缩中间件
app.use(compression());

// JSON解析
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 速率限制
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: process.env.RATE_LIMIT_MAX || 1000, // 限制每个IP 1000次请求
  message: {
    success: false,
    message: '请求过于频繁，请稍后再试',
    retryAfter: '15分钟'
  },
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', limiter);

// 请求日志中间件
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logLevel = res.statusCode >= 400 ? 'error' : 'info';
    
    logger[logLevel](`${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
  });
  
  next();
});

// ========== 路由配置 ==========

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'US Stock Data Service',
    port: PORT,
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  });
});

// API文档端点
app.get('/api/stocks', (req, res) => {
  res.json({
    service: 'Multi-Market Stock Data API',
    version: '2.0.0',
    description: '多市场股票数据服务API - 支持美股、日股、港股、A股',
    supportedMarkets: ['US', 'JP', 'HK', 'CN'],
    endpoints: {
      global: {
        markets: 'GET /api/stocks/markets',
        marketStatus: 'GET /api/stocks/markets/status',
        globalHotStocks: 'GET /api/stocks/stocks/hot/global',
        globalHealth: 'GET /api/stocks/health/global',
        globalCollect: 'POST /api/stocks/collect/global',
        description: '全球市场相关接口'
      },
      market: {
        overview: 'GET /api/stocks/:market/overview',
        hotStocks: 'GET /api/stocks/:market/stocks/hot',
        health: 'GET /api/stocks/:market/health',
        collect: 'POST /api/stocks/:market/collect',
        description: '特定市场接口，:market 可以是 US/JP/HK/CN'
      },
      stocks: {
        snapshot: 'GET /api/stocks/:market/snapshot/:symbol',
        kline: 'GET /api/stocks/:market/kline/:symbol',
        technicals: 'GET /api/stocks/:market/technicals/:symbol',
        description: '个股数据接口'
      },
      legacy: {
        usStock: 'GET /api/us-stock/*',
        description: '美股API向后兼容接口'
      }
    },
    examples: {
      getUsMarketOverview: 'GET /api/stocks/US/overview',
      getJpHotStocks: 'GET /api/stocks/JP/stocks/hot?limit=20',
      getHkStockSnapshot: 'GET /api/stocks/HK/snapshot/0700.HK',
      getCnStockKline: 'GET /api/stocks/CN/kline/000001.SZ?interval=5m&limit=100',
      globalHotStocks: 'GET /api/stocks/stocks/hot/global?limit=50'
    },
    documentation: 'https://github.com/your-repo/multi-market-stock-api'
  });
});

// 美股API文档端点 (向后兼容)
app.get('/api/us-stock', (req, res) => {
  res.json({
    service: 'US Stock Data API (Legacy)',
    version: '1.0.0',
    description: '美股数据抓取服务API - 向后兼容接口',
    notice: '建议使用新的多市场API: /api/stocks/US/*',
    migration: {
      from: '/api/us-stock/overview',
      to: '/api/stocks/US/overview'
    },
    endpoints: {
      market: {
        overview: 'GET /api/us-stock/overview',
        description: '获取美股市场总览数据'
      },
      stocks: {
        snapshot: 'GET /api/us-stock/snapshot/:symbol',
        kline: 'GET /api/us-stock/kline/:symbol',
        technicals: 'GET /api/us-stock/technicals/:symbol',
        description: '获取个股相关数据'
      },
      rankings: {
        hot: 'GET /api/us-stock/rankings/hot',
        gainersLosers: 'GET /api/us-stock/rankings/gainers-losers',
        description: '获取各类榜单数据'
      },
      sectors: {
        rankings: 'GET /api/us-stock/sectors/rankings',
        description: '获取板块数据'
      },
      system: {
        collect: 'POST /api/us-stock/collect',
        health: 'GET /api/us-stock/health',
        cache: 'GET /api/us-stock/cache/stats',
        description: '系统管理功能'
      }
    },
    documentation: 'https://github.com/your-repo/us-stock-api'
  });
});

// 多市场API路由
app.use('/api/stocks', multiMarketRoutes);

// 美股API路由 (保持向后兼容)
app.use('/api/us-stock', usStockRoutes);

// 数据收集管理API路由
app.use('/api/data-collection', dataCollectionRoutes);

// ========== 错误处理 ==========

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: '接口不存在',
    path: req.originalUrl,
    method: req.method,
    availableEndpoints: '/api/us-stock'
  });
});

// 全局错误处理
app.use((error, req, res, next) => {
  logger.error('服务器错误:', error);
  
  // 数据库连接错误
  if (error.code === 'P1001') {
    return res.status(503).json({
      success: false,
      message: '数据库连接失败',
      error: '服务暂时不可用'
    });
  }
  
  // Prisma错误
  if (error.code && error.code.startsWith('P')) {
    return res.status(500).json({
      success: false,
      message: '数据库操作失败',
      error: process.env.NODE_ENV === 'development' ? error.message : '内部服务器错误'
    });
  }
  
  // 默认错误处理
  res.status(error.status || 500).json({
    success: false,
    message: error.message || '内部服务器错误',
    error: process.env.NODE_ENV === 'development' ? error.stack : '请联系管理员'
  });
});

// ========== 服务启动 ==========

// 优雅关闭处理
const gracefulShutdown = (signal) => {
  logger.info(`🛑 收到 ${signal} 信号，开始优雅关闭美股数据API服务器...`);
  
  server.close(async (error) => {
    if (error) {
      logger.error('❌ 服务关闭失败:', error);
      process.exit(1);
    }
    
    logger.info('✅ 美股数据API服务器已停止');
    process.exit(0);
  });
  
  // 强制关闭超时
  setTimeout(() => {
    logger.error('❌ 强制关闭服务 (超时)');
    process.exit(1);
  }, 10000);
};

// 注册信号处理
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// 未捕获异常处理
process.on('uncaughtException', (error) => {
  logger.error('❌ 未捕获异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('❌ 未处理的Promise拒绝:', reason);
  logger.error('Promise:', promise);
  process.exit(1);
});

// 启动服务器
const server = app.listen(PORT, HOST, () => {
  logger.info('🚀 美股数据API服务器已启动');
  logger.info(`📡 服务地址: http://${HOST}:${PORT}`);
  logger.info(`🔍 健康检查: http://${HOST}:${PORT}/health`);
  logger.info(`📊 API文档: http://${HOST}:${PORT}/api/us-stock`);
  logger.info(`🌐 环境: ${process.env.NODE_ENV || 'development'}`);
  
  // 初始化数据收集服务
  try {
    const dataScheduler = new DataCollectionScheduler();
    const dataCollectionController = new DataCollectionController(dataScheduler);
    setDataCollectionController(dataCollectionController);
    logger.info('✅ 数据收集服务已初始化');
  } catch (error) {
    logger.error('❌ 数据收集服务初始化失败:', error);
  }
  
  // 启动后测试数据库连接
  import('./services/markets/UsStockService.js').then(({ default: UsStockService }) => {
    const service = new UsStockService();
    // 简单测试数据库连接
    service.prisma.$connect().then(() => {
      logger.info('✅ 数据库连接正常');
    }).catch(error => {
      logger.error('❌ 数据库连接测试失败:', error);
    });
  }).catch(error => {
    logger.error('❌ 服务初始化失败:', error);
  });
});

export default app;
