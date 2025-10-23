/**
 * 优化的数字货币数据服务主应用
 * 支持分层抓取策略，充分利用API限制
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OptimizedScheduler from './services/OptimizedScheduler.js';
import apiRoutes from './routes/api.js';
import logger from './utils/logger.js';

class OptimizedCryptoDataService {
  constructor() {
    this.app = express();
    this.scheduler = new OptimizedScheduler();
    this.server = null;
    
    this.config = {
      port: process.env.SERVICE_PORT || 8093,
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
        service: 'Optimized Crypto Data Service',
        version: '2.0.0',
        description: '优化的数字货币数据抓取与分析服务',
        status: 'running',
        features: [
          '分层抓取策略 (核心/热门/新兴)',
          '200个热门币种 + 50个新兴币种',
          '充分利用API限制 (10万次/天)',
          '实时数据收集和分析',
          '智能币池管理',
          '市场总览生成'
        ],
        endpoints: {
          overview: '/api/overview',
          pools: '/api/pools',
          health: '/api/health',
          scheduler: '/scheduler/status',
          stats: '/scheduler/stats'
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
    
    this.app.get('/scheduler/stats', async (req, res) => {
      try {
        const stats = this.scheduler.getApiUsageStats();
        res.json({
          success: true,
          data: stats
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });
    
    this.app.post('/scheduler/trigger/:tier', async (req, res) => {
      try {
        const { tier } = req.params;
        logger.info(`🎯 收到手动触发请求: ${tier}层级`);
        
        const result = await this.scheduler.triggerTier(tier);
        
        res.json({
          success: true,
          message: `${tier}层级任务已触发`,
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
      logger.info('🚀 启动优化数字货币数据服务...');
      
      // 启动HTTP服务器
      await this.startServer();
      
      // 启动优化调度器
      this.scheduler.start();
      
      logger.success('✅ 优化数字货币数据服务启动成功');
      logger.info(`📡 HTTP服务: http://${this.config.host}:${this.config.port}`);
      logger.info(`💚 健康检查: http://${this.config.host}:${this.config.port}/api/health`);
      logger.info(`📊 调度器状态: http://${this.config.host}:${this.config.port}/scheduler/status`);
      logger.info(`📈 API使用统计: http://${this.config.host}:${this.config.port}/scheduler/stats`);
      logger.info(`🎯 手动触发: POST http://${this.config.host}:${this.config.port}/scheduler/trigger/{tier}`);
      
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
const service = new OptimizedCryptoDataService();
service.start();
