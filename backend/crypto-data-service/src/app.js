/**
 * 数字货币数据服务主应用
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import SimpleEnhancedScheduler from './services/SimpleEnhancedScheduler.js';
import apiRoutes from './routes/api.js';
import logger from './utils/logger.js';

class CryptoDataService {
  constructor() {
    this.app = express();
    this.scheduler = new SimpleEnhancedScheduler();
    this.server = null;
    
    this.config = {
      port: process.env.SERVICE_PORT || 8092,
      host: process.env.SERVICE_HOST || '0.0.0.0'
    };
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * 设置中间件
   */
  setupMiddleware() {
    // CORS
    this.app.use(cors({
      origin: ['http://localhost:3000', 'http://localhost:8084', 'http://localhost:8090'],
      credentials: true
    }));
    
    // JSON解析
    this.app.use(express.json({ limit: '1mb' }));
    
    // 请求日志
    this.app.use((req, res, next) => {
      logger.debug(`${req.method} ${req.path} - ${req.ip}`);
      next();
    });
  }

  /**
   * 设置路由
   */
  setupRoutes() {
    // 根路径 - 服务信息
    this.app.get('/', (req, res) => {
      res.json({
        service: 'Enhanced Crypto Data Service',
        version: '2.0.0',
        description: '增强版数字货币数据抓取与分析服务',
        status: 'running',
        features: [
          '热门200币池管理',
          '新兴大波动币识别',
          'K线数据收集 (1m/5m/1h/1d)',
          '技术指标计算 (EMA/RSI/MACD/BB/ATR)',
          '市场总览与板块分析',
          '相对成交量与异动检测'
        ],
        endpoints: {
          overview: '/api/overview',
          sectorRankings: '/api/sectors/rankings',
          assetRankings: '/api/assets/rankings',
          pools: '/api/pools',
          klines: '/api/klines/:symbol',
          indicators: '/api/indicators/:symbol',
          health: '/api/health',
          scheduler: '/scheduler/status'
        },
        timestamp: new Date().toISOString()
      });
    });

    // API路由
    this.app.use('/api', apiRoutes);
    
    // 调度器管理路由
    this.app.get('/scheduler/status', async (req, res) => {
      try {
        const status = this.scheduler.getStatus();
        res.json({
          success: true,
          data: status
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });
    
    this.app.post('/scheduler/trigger/:taskName', async (req, res) => {
      try {
        const { taskName } = req.params;
        logger.info(`🎯 收到手动触发请求: ${taskName}`);
        
        const result = await this.scheduler.triggerTask(taskName);
        
        res.json({
          success: true,
          message: `任务 ${taskName} 已触发`,
          data: result
        });
      } catch (error) {
        logger.error('手动触发失败:', error);
        res.status(500).json({
          success: false,
          message: '触发失败',
          error: error.message
        });
      }
    });
  }

  /**
   * 设置错误处理
   */
  setupErrorHandling() {
    // 404处理
    this.app.use((req, res) => {
      res.status(404).json({
        success: false,
        message: '接口不存在',
        path: req.path
      });
    });
    
    // 全局错误处理
    this.app.use((error, req, res, next) => {
      logger.error('全局错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : '请联系管理员'
      });
    });
    
    // 进程异常处理
    process.on('uncaughtException', (error) => {
      logger.error('未捕获异常:', error);
      this.gracefulShutdown('uncaughtException');
    });
    
    process.on('unhandledRejection', (reason) => {
      logger.error('未处理Promise拒绝:', reason);
      this.gracefulShutdown('unhandledRejection');
    });
    
    process.on('SIGTERM', () => {
      logger.info('收到SIGTERM信号');
      this.gracefulShutdown('SIGTERM');
    });
    
    process.on('SIGINT', () => {
      logger.info('收到SIGINT信号');
      this.gracefulShutdown('SIGINT');
    });
  }

  /**
   * 启动服务
   */
  async start() {
    try {
      logger.info('🚀 启动增强版数字货币数据服务...');
      
      // 启动HTTP服务器
      await this.startServer();
      
      // 启动增强调度器
      this.scheduler.start();
      
      logger.success('✅ 增强版数字货币数据服务启动成功');
      logger.info(`📡 HTTP服务: http://${this.config.host}:${this.config.port}`);
      logger.info(`💚 健康检查: http://${this.config.host}:${this.config.port}/api/health`);
      logger.info(`📊 调度器状态: http://${this.config.host}:${this.config.port}/scheduler/status`);
      logger.info(`🎯 手动触发: POST http://${this.config.host}:${this.config.port}/scheduler/trigger/{taskName}`);
      
    } catch (error) {
      logger.error('❌ 服务启动失败:', error);
      process.exit(1);
    }
  }

  /**
   * 启动HTTP服务器
   */
  async startServer() {
    return new Promise((resolve, reject) => {
      this.server = this.app.listen(this.config.port, this.config.host, (error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
      
      this.server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
          reject(new Error(`端口 ${this.config.port} 已被占用`));
        } else {
          reject(error);
        }
      });
    });
  }

  /**
   * 优雅关闭
   */
  async gracefulShutdown(signal) {
    logger.info(`🛑 收到 ${signal} 信号，开始优雅关闭...`);
    
    try {
      // 停止调度器
      if (this.scheduler) {
        await this.scheduler.cleanup();
      }
      
      // 停止HTTP服务器
      if (this.server) {
        await new Promise((resolve) => {
          this.server.close(resolve);
        });
      }
      
      logger.success('✅ 优雅关闭完成');
      process.exit(0);
      
    } catch (error) {
      logger.error('❌ 优雅关闭失败:', error);
      process.exit(1);
    }
  }
}

// 启动服务
const service = new CryptoDataService();
service.start();
