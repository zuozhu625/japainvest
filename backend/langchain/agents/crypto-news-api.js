#!/usr/bin/env node

/**
 * 数字货币新闻智能体 HTTP API 服务
 * 端口: 8091
 * 提供手动触发、状态查询、健康检查等API接口
 */

import express from 'express';
import cors from 'cors';
import { CryptoNewsAgent } from './crypto-news-agent.js';
import { logger } from '../../src/utils/logger.js';

const app = express();
const PORT = process.env.CRYPTO_NEWS_API_PORT || 8091;

// 中间件
app.use(cors());
app.use(express.json());

// 智能体实例
let cryptoAgent = null;
let isRunning = false;
let lastRunTime = null;
let lastRunStatus = null;
let runCount = 0;

// 初始化智能体
async function initializeAgent() {
  try {
    cryptoAgent = new CryptoNewsAgent();
    logger.info('✅ 数字货币新闻智能体已初始化');
  } catch (error) {
    logger.error('❌ 数字货币新闻智能体初始化失败:', error);
    throw error;
  }
}

// API 路由

/**
 * 健康检查
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'crypto-news-agent',
    port: PORT,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    isRunning,
    lastRunTime,
    lastRunStatus,
    runCount
  });
});

/**
 * 获取服务状态
 */
app.get('/status', (req, res) => {
  res.json({
    service: 'crypto-news-agent',
    port: PORT,
    isRunning,
    lastRunTime,
    lastRunStatus,
    runCount,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString()
  });
});

/**
 * 手动触发新闻抓取
 */
app.post('/trigger', async (req, res) => {
  if (isRunning) {
    return res.status(409).json({
      error: '智能体正在运行中，请稍后再试',
      isRunning: true,
      lastRunTime
    });
  }

  try {
    isRunning = true;
    lastRunTime = new Date().toISOString();
    runCount++;
    
    logger.info('🚀 手动触发数字货币新闻抓取...');
    
    const result = await cryptoAgent.run();
    
    lastRunStatus = 'success';
    isRunning = false;
    
    res.json({
      success: true,
      message: '数字货币新闻抓取完成',
      runTime: lastRunTime,
      runCount,
      result
    });
    
    logger.info('✅ 手动触发的数字货币新闻抓取完成');
    
  } catch (error) {
    lastRunStatus = 'error';
    isRunning = false;
    
    logger.error('❌ 手动触发的数字货币新闻抓取失败:', error);
    
    res.status(500).json({
      error: '数字货币新闻抓取失败',
      message: error.message,
      runTime: lastRunTime,
      runCount
    });
  }
});

/**
 * 获取RSS源状态
 */
app.get('/rss-sources', (req, res) => {
  if (!cryptoAgent) {
    return res.status(503).json({
      error: '智能体未初始化'
    });
  }

  try {
    const sources = cryptoAgent.rssSources.map(source => ({
      name: source.name,
      url: source.url,
      language: source.language,
      priority: source.priority,
      enabled: source.enabled,
      successCount: source.successCount,
      failureCount: source.failureCount,
      lastSuccess: source.lastSuccess,
      lastFailure: source.lastFailure,
      successRate: source.successCount + source.failureCount > 0 
        ? (source.successCount / (source.successCount + source.failureCount) * 100).toFixed(2) + '%'
        : 'N/A'
    }));

    res.json({
      totalSources: sources.length,
      enabledSources: sources.filter(s => s.enabled).length,
      sources
    });
  } catch (error) {
    logger.error('获取RSS源状态失败:', error);
    res.status(500).json({
      error: '获取RSS源状态失败',
      message: error.message
    });
  }
});

/**
 * 启用/禁用RSS源
 */
app.patch('/rss-sources/:sourceName', (req, res) => {
  if (!cryptoAgent) {
    return res.status(503).json({
      error: '智能体未初始化'
    });
  }

  const { sourceName } = req.params;
  const { enabled } = req.body;

  try {
    const source = cryptoAgent.rssSources.find(s => s.name === sourceName);
    if (!source) {
      return res.status(404).json({
        error: `RSS源 "${sourceName}" 未找到`
      });
    }

    source.enabled = Boolean(enabled);
    
    res.json({
      success: true,
      message: `RSS源 "${sourceName}" 已${enabled ? '启用' : '禁用'}`,
      source: {
        name: source.name,
        enabled: source.enabled
      }
    });

    logger.info(`RSS源 "${sourceName}" 已${enabled ? '启用' : '禁用'}`);
    
  } catch (error) {
    logger.error('更新RSS源状态失败:', error);
    res.status(500).json({
      error: '更新RSS源状态失败',
      message: error.message
    });
  }
});

/**
 * 获取运行统计
 */
app.get('/stats', (req, res) => {
  res.json({
    service: 'crypto-news-agent',
    runCount,
    lastRunTime,
    lastRunStatus,
    isRunning,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString()
  });
});

// 错误处理中间件
app.use((error, req, res, next) => {
  logger.error('API错误:', error);
  res.status(500).json({
    error: '内部服务器错误',
    message: error.message
  });
});

// 404处理
app.use((req, res) => {
  res.status(404).json({
    error: '接口未找到',
    path: req.path,
    method: req.method
  });
});

// 启动服务器
async function startServer() {
  try {
    // 初始化智能体
    await initializeAgent();
    
    // 启动定时任务（每小时执行一次）
    setInterval(async () => {
      if (!isRunning) {
        try {
          isRunning = true;
          lastRunTime = new Date().toISOString();
          runCount++;
          
          logger.info('⏰ 定时执行数字货币新闻抓取...');
          await cryptoAgent.run();
          
          lastRunStatus = 'success';
          isRunning = false;
          
          logger.info('✅ 定时数字货币新闻抓取完成');
        } catch (error) {
          lastRunStatus = 'error';
          isRunning = false;
          logger.error('❌ 定时数字货币新闻抓取失败:', error);
        }
      }
    }, 60 * 60 * 1000); // 每小时执行一次
    
    // 启动HTTP服务器
    app.listen(PORT, () => {
      logger.info(`🚀 数字货币新闻智能体API服务已启动`);
      logger.info(`📡 服务地址: http://localhost:${PORT}`);
      logger.info(`🔍 健康检查: http://localhost:${PORT}/health`);
      logger.info(`📊 服务状态: http://localhost:${PORT}/status`);
      logger.info(`🎯 手动触发: POST http://localhost:${PORT}/trigger`);
    });
    
  } catch (error) {
    logger.error('❌ 数字货币新闻智能体API服务启动失败:', error);
    process.exit(1);
  }
}

// 优雅关闭
process.on('SIGTERM', () => {
  logger.info('收到SIGTERM信号，正在关闭服务...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('收到SIGINT信号，正在关闭服务...');
  process.exit(0);
});

// 启动服务
startServer().catch(error => {
  logger.error('服务启动失败:', error);
  process.exit(1);
});