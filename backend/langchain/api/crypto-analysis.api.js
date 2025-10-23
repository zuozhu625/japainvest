/**
 * 每日数字货币行情分析 API 服务
 * 提供 HTTP 接口访问智能体功能
 */

const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const DailyCryptoAnalysisAgent = require('../agents/daily-crypto-analysis.agent');

class CryptoAnalysisAPI {
  constructor(options = {}) {
    this.app = express();
    this.port = options.port || process.env.CRYPTO_ANALYSIS_PORT || 3001;
    this.agent = new DailyCryptoAnalysisAgent(options.agentConfig);
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * 设置中间件
   */
  setupMiddleware() {
    // 安全中间件
    this.app.use(helmet());
    
    // CORS 配置
    this.app.use(cors({
      origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
      credentials: true
    }));

    // 请求解析
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // 请求限制
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15分钟
      max: 100, // 限制每个IP 15分钟内最多100个请求
      message: {
        error: 'Too many requests from this IP, please try again later.',
        code: 'RATE_LIMIT_EXCEEDED'
      }
    });
    this.app.use(limiter);

    // 分析请求的特殊限制（更严格）
    const analysisLimiter = rateLimit({
      windowMs: 60 * 60 * 1000, // 1小时
      max: 10, // 限制每个IP 1小时内最多10次分析请求
      message: {
        error: 'Too many analysis requests, please try again later.',
        code: 'ANALYSIS_RATE_LIMIT_EXCEEDED'
      }
    });
    this.app.use('/api/v1/analysis', analysisLimiter);

    // 请求日志
    this.app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path} - IP: ${req.ip}`);
      next();
    });
  }

  /**
   * 设置路由
   */
  setupRoutes() {
    const router = express.Router();

    // 健康检查
    router.get('/health', async (req, res) => {
      try {
        const health = await this.agent.healthCheck();
        res.status(health.status === 'healthy' ? 200 : 503).json(health);
      } catch (error) {
        res.status(500).json({
          status: 'error',
          message: 'Health check failed',
          error: error.message
        });
      }
    });

    // 智能体状态
    router.get('/status', (req, res) => {
      try {
        const status = this.agent.getAgentStatus();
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

    // 执行每日分析
    router.post('/analysis/daily', async (req, res) => {
      try {
        const { asOfDate, ...customParams } = req.body;

        // 验证必需参数
        if (!asOfDate) {
          return res.status(400).json({
            success: false,
            error: 'Missing required parameter: asOfDate',
            code: 'MISSING_PARAMETER'
          });
        }

        // 验证日期格式
        if (!/^\d{4}-\d{2}-\d{2}$/.test(asOfDate)) {
          return res.status(400).json({
            success: false,
            error: 'Invalid date format. Expected: YYYY-MM-DD',
            code: 'INVALID_DATE_FORMAT'
          });
        }

        // 验证日期不能是未来日期
        const analysisDate = new Date(asOfDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (analysisDate > today) {
          return res.status(400).json({
            success: false,
            error: 'Analysis date cannot be in the future',
            code: 'FUTURE_DATE_NOT_ALLOWED'
          });
        }

        console.log(`🚀 开始执行每日分析 API 请求 - 日期: ${asOfDate}`);
        
        // 执行分析
        const result = await this.agent.performDailyAnalysis(asOfDate, customParams);
        
        if (result.success) {
          res.json({
            success: true,
            data: {
              report: result.report,
              stats: result.stats,
              analysisDate: result.analysisDate,
              generatedAt: result.generatedAt
            }
          });
        } else {
          res.status(500).json({
            success: false,
            error: result.error,
            data: {
              report: result.report, // 错误报告
              analysisDate: result.analysisDate,
              generatedAt: result.generatedAt
            }
          });
        }

      } catch (error) {
        console.error('❌ 每日分析 API 执行失败:', error);
        res.status(500).json({
          success: false,
          error: 'Internal server error during analysis',
          message: error.message,
          code: 'ANALYSIS_EXECUTION_ERROR'
        });
      }
    });

    // 批量分析（多个日期）
    router.post('/analysis/batch', async (req, res) => {
      try {
        const { dates, ...customParams } = req.body;

        // 验证参数
        if (!dates || !Array.isArray(dates) || dates.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'Missing or invalid parameter: dates (should be array)',
            code: 'MISSING_PARAMETER'
          });
        }

        // 限制批量处理数量
        if (dates.length > 7) {
          return res.status(400).json({
            success: false,
            error: 'Too many dates for batch analysis (max: 7)',
            code: 'BATCH_SIZE_EXCEEDED'
          });
        }

        console.log(`🚀 开始执行批量分析 - 日期数量: ${dates.length}`);

        const results = [];
        
        for (const date of dates) {
          try {
            const result = await this.agent.performDailyAnalysis(date, customParams);
            results.push({
              date,
              success: result.success,
              report: result.report,
              stats: result.stats,
              error: result.error || null
            });
          } catch (error) {
            results.push({
              date,
              success: false,
              report: null,
              stats: null,
              error: error.message
            });
          }
        }

        const successCount = results.filter(r => r.success).length;
        
        res.json({
          success: true,
          data: {
            results,
            summary: {
              total: dates.length,
              successful: successCount,
              failed: dates.length - successCount
            }
          }
        });

      } catch (error) {
        console.error('❌ 批量分析 API 执行失败:', error);
        res.status(500).json({
          success: false,
          error: 'Internal server error during batch analysis',
          message: error.message,
          code: 'BATCH_ANALYSIS_ERROR'
        });
      }
    });

    // 获取配置信息
    router.get('/config', (req, res) => {
      try {
        const config = {
          coreSymbols: this.agent.config.coreSymbols,
          focusSectors: this.agent.config.focusSectors,
          topNGainers: this.agent.config.topNGainers,
          topNLosers: this.agent.config.topNLosers,
          minMcapUsd: this.agent.config.minMcapUsd,
          minVolumeUsd: this.agent.config.minVolumeUsd,
          outputLanguage: this.agent.config.outputLanguage,
          dateFormat: this.agent.config.dateFormat,
          fundFlowMethodLabel: this.agent.config.fundFlowMethodLabel
        };

        res.json({
          success: true,
          data: config
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // API 文档
    router.get('/docs', (req, res) => {
      const docs = {
        title: 'Daily Cryptocurrency Market Analysis API',
        version: '1.0.0',
        description: '每日数字货币行情分析智能体 API 服务',
        endpoints: {
          'GET /api/v1/health': {
            description: '健康检查',
            response: 'Health status object'
          },
          'GET /api/v1/status': {
            description: '获取智能体状态',
            response: 'Agent status information'
          },
          'POST /api/v1/analysis/daily': {
            description: '执行每日分析',
            parameters: {
              asOfDate: 'string (YYYY-MM-DD) - 分析日期',
              coreSymbols: 'array (optional) - 核心币种列表',
              focusSectors: 'number (optional) - 关注板块数量',
              topNGainers: 'number (optional) - 涨幅榜数量',
              topNLosers: 'number (optional) - 跌幅榜数量',
              minMcapUsd: 'number (optional) - 最小市值过滤',
              minVolumeUsd: 'number (optional) - 最小成交量过滤'
            },
            response: 'Analysis report in Japanese'
          },
          'POST /api/v1/analysis/batch': {
            description: '批量分析（多个日期）',
            parameters: {
              dates: 'array - 日期列表 (YYYY-MM-DD)',
              '...customParams': 'object - 自定义参数'
            },
            response: 'Batch analysis results'
          },
          'GET /api/v1/config': {
            description: '获取配置信息',
            response: 'Current configuration'
          }
        },
        examples: {
          dailyAnalysis: {
            url: 'POST /api/v1/analysis/daily',
            body: {
              asOfDate: '2024-01-15',
              coreSymbols: ['BTC', 'ETH', 'BNB'],
              focusSectors: 10
            }
          }
        }
      };

      res.json(docs);
    });

    // 挂载路由
    this.app.use('/api/v1', router);

    // 根路径重定向到文档
    this.app.get('/', (req, res) => {
      res.redirect('/api/v1/docs');
    });
  }

  /**
   * 设置错误处理
   */
  setupErrorHandling() {
    // 404 处理
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        code: 'NOT_FOUND',
        availableEndpoints: [
          'GET /api/v1/health',
          'GET /api/v1/status', 
          'POST /api/v1/analysis/daily',
          'POST /api/v1/analysis/batch',
          'GET /api/v1/config',
          'GET /api/v1/docs'
        ]
      });
    });

    // 全局错误处理
    this.app.use((error, req, res, next) => {
      console.error('❌ API 全局错误:', error);
      
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
        code: 'INTERNAL_SERVER_ERROR'
      });
    });
  }

  /**
   * 启动服务器
   * @returns {Promise} 启动结果
   */
  async start() {
    return new Promise((resolve, reject) => {
      try {
        const server = this.app.listen(this.port, () => {
          console.log(`🚀 每日数字货币分析 API 服务已启动`);
          console.log(`📡 服务地址: http://localhost:${this.port}`);
          console.log(`📚 API 文档: http://localhost:${this.port}/api/v1/docs`);
          console.log(`💚 健康检查: http://localhost:${this.port}/api/v1/health`);
          
          resolve(server);
        });

        server.on('error', (error) => {
          console.error('❌ 服务器启动失败:', error);
          reject(error);
        });

      } catch (error) {
        console.error('❌ 服务器初始化失败:', error);
        reject(error);
      }
    });
  }

  /**
   * 停止服务器
   * @param {Object} server - 服务器实例
   * @returns {Promise} 停止结果
   */
  async stop(server) {
    return new Promise((resolve) => {
      if (server) {
        server.close(() => {
          console.log('🛑 每日数字货币分析 API 服务已停止');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

module.exports = CryptoAnalysisAPI;