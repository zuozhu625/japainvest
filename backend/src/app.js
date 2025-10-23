import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

// 导入配置和中间件
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';

// 导入路由
import articlesRouter from './routes/articles.js';
import authorsRouter from './routes/authors.js';
import analysisRouter from './routes/analysis.js';
import webhookRouter from './routes/webhooks.js';
import cryptoRouter from './routes/crypto.js';
import stockRouter from './routes/stock.js';
import cryptoAnalysisRouter from './routes/crypto-analysis.js';
import stockAnalysisRouter from './routes/stock-analysis.js';
import expertInsightsRouter from './routes/expert-insights.js';
import stockIndividualRouter from './routes/stock-individual.js';
import cryptoIndividualRouter from './routes/crypto-individual.js';
import stockExpertRouter from './routes/stock-expert.js';
// import enhancedCryptoRouter from './routes/enhancedCrypto.js'; // 已移至独立数据服务

// 导入新闻智能体路由
import newsAgentRouter from '../langchain/routes/news-agent.routes.js';

// 加载环境变量
dotenv.config();

const app = express();

// 安全中间件
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS配置
app.use(cors({
  origin: config.cors.origin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// 基础中间件
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 日志中间件
app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim())
  }
}));

// 速率限制
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: {
    error: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// 健康检查端点
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'Financial Insight JP Backend',
    version: process.env.npm_package_version || '1.0.0',
    environment: config.env
  });
});

// API路由
const apiRouter = express.Router();

// 挂载子路由
apiRouter.use('/articles', articlesRouter);        // 通用文章接口（保持兼容性）
apiRouter.use('/authors', authorsRouter);
apiRouter.use('/analysis', analysisRouter);        // 通用分析接口（保持兼容性）
apiRouter.use('/webhook', webhookRouter);
apiRouter.use('/crypto', cryptoRouter);            // 数字货币专用接口
apiRouter.use('/stock', stockRouter);              // 股票专用接口
apiRouter.use('/crypto-analysis', cryptoAnalysisRouter);  // 数字货币分析专用接口
apiRouter.use('/stock-analysis', stockAnalysisRouter);    // 股票分析专用接口
apiRouter.use('/stock-individual', stockIndividualRouter); // 个股分析专用接口
apiRouter.use('/crypto-individual', cryptoIndividualRouter); // 数字货币个股分析专用接口
apiRouter.use('/stock-expert', stockExpertRouter); // 股票专家解读专用接口
apiRouter.use('/expert-insights', expertInsightsRouter);  // 专家解读服务接口
// apiRouter.use('/enhanced', enhancedCryptoRouter);      // 已移至独立数据服务 (端口8092)

// API版本路由
app.use(`/api/${config.apiVersion}`, apiRouter);

// 新闻智能体路由
app.use('/api/v1/news-agent', newsAgentRouter);

// 根路径
app.get('/', (req, res) => {
  res.json({
    message: 'Financial Insight JP Backend API',
    version: config.apiVersion,
    documentation: `/api/${config.apiVersion}/docs`,
    health: '/health'
  });
});

// 错误处理中间件
app.use(notFoundHandler);
app.use(errorHandler);

// 启动服务器
const PORT = config.port;
// 智能体已剥离为独立服务，不再在后端启动

const server = app.listen(PORT, () => {
  logger.info(`🚀 Financial Insight JP Backend started on port ${PORT}`);
  logger.info(`📖 Environment: ${config.env}`);
  logger.info(`🔗 API Base URL: http://localhost:${PORT}/api/${config.apiVersion}`);
  logger.info(`💚 Health Check: http://localhost:${PORT}/health`);
  logger.info(`📝 智能体已剥离为独立服务，如需启动请单独运行`);
});

// 优雅关闭
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

// 未捕获异常处理
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

export default app;