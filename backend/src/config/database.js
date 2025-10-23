import { PrismaClient } from '@prisma/client';
import { logger, logQuery } from '../utils/logger.js';
import config from './index.js';

// Prisma客户端实例
let prisma;

// 创建Prisma客户端
const createPrismaClient = () => {
  const client = new PrismaClient({
    log: [
      {
        emit: 'event',
        level: 'query',
      },
      {
        emit: 'event',
        level: 'error',
      },
      {
        emit: 'event',
        level: 'info',
      },
      {
        emit: 'event',
        level: 'warn',
      },
    ],
    errorFormat: 'pretty',
  });

  // 监听查询事件
  client.$on('query', (e) => {
    logQuery(e.query, e.params, e.duration);
  });

  // 监听错误事件
  client.$on('error', (e) => {
    logger.error('Database error:', e);
  });

  // 监听信息事件
  client.$on('info', (e) => {
    logger.info('Database info:', e.message);
  });

  // 监听警告事件
  client.$on('warn', (e) => {
    logger.warn('Database warning:', e.message);
  });

  return client;
};

// 获取Prisma客户端实例
export const getPrismaClient = () => {
  if (!prisma) {
    prisma = createPrismaClient();
  }
  return prisma;
};

// 连接数据库
export const connectDatabase = async () => {
  try {
    const client = getPrismaClient();
    await client.$connect();
    logger.info('Database connected successfully');
    
    // 测试连接
    await client.$queryRaw`SELECT 1`;
    logger.info('Database connection test passed');
    
    return client;
  } catch (error) {
    logger.error('Failed to connect to database:', error);
    throw error;
  }
};

// 断开数据库连接
export const disconnectDatabase = async () => {
  try {
    if (prisma) {
      await prisma.$disconnect();
      logger.info('Database disconnected successfully');
    }
  } catch (error) {
    logger.error('Error disconnecting from database:', error);
    throw error;
  }
};

// 健康检查
export const checkDatabaseHealth = async () => {
  try {
    const client = getPrismaClient();
    const startTime = Date.now();
    
    await client.$queryRaw`SELECT 1`;
    
    const responseTime = Date.now() - startTime;
    
    return {
      status: 'healthy',
      responseTime,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Database health check failed:', error);
    return {
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString(),
    };
  }
};

// 数据库统计信息
export const getDatabaseStats = async () => {
  try {
    const client = getPrismaClient();
    
    const [
      articleCount,
      authorCount,
      tagCount,
      analysisCount,
    ] = await Promise.all([
      client.article.count(),
      client.author.count(),
      client.tag.count(),
      client.analysis.count(),
    ]);
    
    return {
      articles: articleCount,
      authors: authorCount,
      tags: tagCount,
      analysis: analysisCount,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Failed to get database stats:', error);
    throw error;
  }
};

// 清理过期数据
export const cleanupExpiredData = async () => {
  try {
    const client = getPrismaClient();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    // 清理过期的webhook日志
    const deletedWebhookLogs = await client.webhookLog.deleteMany({
      where: {
        createdAt: {
          lt: thirtyDaysAgo,
        },
        status: 'processed',
      },
    });
    
    // 清理过期的市场数据（保留最近7天）
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const deletedMarketData = await client.marketData.deleteMany({
      where: {
        timestamp: {
          lt: sevenDaysAgo,
        },
      },
    });
    
    logger.info(`Cleanup completed: ${deletedWebhookLogs.count} webhook logs, ${deletedMarketData.count} market data records deleted`);
    
    return {
      webhookLogs: deletedWebhookLogs.count,
      marketData: deletedMarketData.count,
    };
  } catch (error) {
    logger.error('Failed to cleanup expired data:', error);
    throw error;
  }
};

// 导出prisma实例和默认函数
export { getPrismaClient as prisma };
export default getPrismaClient;