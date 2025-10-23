/**
 * 数字货币数据智能体
 * 整合数据收集、调度、API服务等功能
 */

import express from 'express';
import cors from 'cors';
import CryptoScheduler from './CryptoScheduler.js';
import cryptoDataRoutes from '../routes/cryptoData.js';
import logger from '../utils/logger.js';

class CryptoDataAgent {
  constructor() {
    this.app = express();
    this.scheduler = new CryptoScheduler();
    this.server = null;
    this.isRunning = false;
    
    // 配置
    this.config = {
      port: process.env.CRYPTO_DATA_PORT || 8091,
      host: process.env.CRYPTO_DATA_HOST || '0.0.0.0',
      enableScheduler: process.env.ENABLE_CRYPTO_SCHEDULER !== 'false',
      enableAPI: process.env.ENABLE_CRYPTO_API !== 'false'
    };
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * 设置中间件
   */
  setupMiddleware() {
    // CORS配置
    this.app.use(cors({
      origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:8084'],
      credentials: true
    }));
    
    // JSON解析
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    
    // 请求日志
    this.app.use((req, res, next) => {
      logger.info(`${req.method} ${req.path} - ${req.ip}`);
      next();
    });
  }

  /**
   * 设置路由
   */
  setupRoutes() {
    // 健康检查
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        service: 'crypto-data-agent',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        scheduler_running: this.scheduler.isRunning,
        memory_usage: process.memoryUsage()
      });
    });
    
    // API文档
    this.app.get('/', (req, res) => {
      res.json({
        service: 'Crypto Data Agent',
        version: '1.0.0',
        description: '数字货币数据抓取与分析服务',
        endpoints: {
          health: '/health',
          api_base: '/api/v1/crypto',
          documentation: {
            overview: 'GET /api/v1/crypto/overview',
            sectors: 'GET /api/v1/crypto/sectors',
            sector_rankings: 'GET /api/v1/crypto/sectors/rankings',
            asset_rankings: 'GET /api/v1/crypto/assets/rankings',
            sector_detail: 'GET /api/v1/crypto/sectors/:sectorId'
          }
        },
        features: [
          '20分钟滚动数据收集',
          '板块/赛道涨跌幅分析',
          '市值加权与等权收益计算',
          'Redis缓存优化',
          '日度数据归档',
          'API限频与质量控制'
        ],
        timestamp: new Date().toISOString()
      });
    });
    
    // 数字货币数据API
    if (this.config.enableAPI) {
      this.app.use('/api/v1/crypto', cryptoDataRoutes);
    }
    
    // 调度器控制API
    this.app.get('/scheduler/status', (req, res) => {
      res.json({
        success: true,
        data: this.scheduler.getStatus()
      });
    });
    
    this.app.post('/scheduler/start', async (req, res) => {
      try {
        if (this.scheduler.isRunning) {
          return res.status(400).json({
            success: false,
            message: '调度器已在运行中'
          });
        }
        
        await this.scheduler.start();
        
        res.json({
          success: true,
          message: '调度器启动成功'
        });
        
      } catch (error) {
        logger.error('启动调度器失败:', error);
        res.status(500).json({
          success: false,
          message: '启动调度器失败',
          error: error.message
        });
      }
    });
    
    this.app.post('/scheduler/stop', async (req, res) => {
      try {
        if (!this.scheduler.isRunning) {
          return res.status(400).json({
            success: false,
            message: '调度器未在运行'
          });
        }
        
        await this.scheduler.stop();
        
        res.json({
          success: true,
          message: '调度器停止成功'
        });
        
      } catch (error) {
        logger.error('停止调度器失败:', error);
        res.status(500).json({
          success: false,
          message: '停止调度器失败',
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
        path: req.path,
        method: req.method
      });
    });
    
    // 全局错误处理
    this.app.use((error, req, res, next) => {
      logger.error('全局错误处理:', error);
      
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : '请联系管理员'
      });
    });
    
    // 进程异常处理
    process.on('uncaughtException', (error) => {
      logger.error('未捕获的异常:', error);
      this.gracefulShutdown('uncaughtException');
    });
    
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('未处理的Promise拒绝:', reason);
      this.gracefulShutdown('unhandledRejection');
    });
    
    // 优雅关闭信号处理
    process.on('SIGTERM', () => {
      logger.info('收到SIGTERM信号，开始优雅关闭...');
      this.gracefulShutdown('SIGTERM');
    });
    
    process.on('SIGINT', () => {
      logger.info('收到SIGINT信号，开始优雅关闭...');
      this.gracefulShutdown('SIGINT');
    });
  }

  /**
   * 启动服务
   */
  async start() {
    if (this.isRunning) {
      logger.warn('⚠️ 服务已在运行中');
      return;
    }

    try {
      logger.info('🚀 启动数字货币数据智能体...');
      
      // 启动HTTP服务器
      await this.startHTTPServer();
      
      // 启动调度器
      if (this.config.enableScheduler) {
        await this.scheduler.start();
      }
      
      this.isRunning = true;
      
      logger.info('✅ 数字货币数据智能体启动成功');
      logger.info(`📡 HTTP服务: http://${this.config.host}:${this.config.port}`);
      logger.info(`📊 API文档: http://${this.config.host}:${this.config.port}/`);
      logger.info(`💚 健康检查: http://${this.config.host}:${this.config.port}/health`);
      
      if (this.config.enableScheduler) {
        logger.info('⏰ 数据调度器: 已启动 (20分钟滚动收集)');
      }
      
    } catch (error) {
      logger.error('❌ 启动失败:', error);
      throw error;
    }
  }

  /**
   * 启动HTTP服务器
   */
  async startHTTPServer() {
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
   * 停止服务
   */
  async stop() {
    if (!this.isRunning) {
      logger.warn('⚠️ 服务未在运行');
      return;
    }

    logger.info('🛑 停止数字货币数据智能体...');
    
    try {
      // 停止调度器
      if (this.scheduler.isRunning) {
        await this.scheduler.stop();
      }
      
      // 停止HTTP服务器
      if (this.server) {
        await new Promise((resolve) => {
          this.server.close(resolve);
        });
      }
      
      this.isRunning = false;
      logger.info('✅ 数字货币数据智能体已停止');
      
    } catch (error) {
      logger.error('❌ 停止服务时出错:', error);
      throw error;
    }
  }

  /**
   * 优雅关闭
   */
  async gracefulShutdown(signal) {
    logger.info(`🛑 收到 ${signal} 信号，开始优雅关闭...`);
    
    try {
      await this.stop();
      logger.info('✅ 优雅关闭完成');
      process.exit(0);
      
    } catch (error) {
      logger.error('❌ 优雅关闭失败:', error);
      process.exit(1);
    }
  }

  /**
   * 重启服务
   */
  async restart() {
    logger.info('🔄 重启数字货币数据智能体...');
    
    try {
      await this.stop();
      await new Promise(resolve => setTimeout(resolve, 2000)); // 等待2秒
      await this.start();
      
      logger.info('✅ 重启完成');
      
    } catch (error) {
      logger.error('❌ 重启失败:', error);
      throw error;
    }
  }

  /**
   * 获取服务状态
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      config: this.config,
      scheduler: this.scheduler.getStatus(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString()
    };
  }
}

// 如果直接运行此文件，启动服务
if (import.meta.url === `file://${process.argv[1]}`) {
  const agent = new CryptoDataAgent();
  
  agent.start().catch((error) => {
    logger.error('💥 启动失败:', error);
    process.exit(1);
  });
}

export default CryptoDataAgent;

