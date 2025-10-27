import express from 'express';
import { getPrismaClient } from '../config/database.js';

const prisma = getPrismaClient();
import { asyncHandler } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';
import config from '../config/index.js';
import { determinePublishTime } from '../config/publishing-schedule.js';

// Slug生成工具函数
const generateSlug = (title) => {
  if (!title) return 'article-' + Date.now();
  return title
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 100) + '-' + Date.now();
};

const router = express.Router();

// n8n webhook处理 - 通用文章上传
router.post('/n8n/article', asyncHandler(async (req, res) => {
  const { source, data, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: source || 'n8n',
        endpoint: '/webhooks/n8n/article',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    // 处理文章数据
    if (data && data.articles) {
      for (const articleData of data.articles) {
        try {
          // 检查文章是否已存在
          const existingArticle = await prisma.article.findFirst({
            where: {
              OR: [
                { externalId: articleData.id },
                { url: articleData.url }
              ]
            }
          });
          
          if (!existingArticle) {
            // 创建新文章
            await prisma.article.create({
              data: {
                title: articleData.title,
                content: articleData.content,
                summary: articleData.summary,
                slug: generateSlug(articleData.title),
                url: articleData.url,
                externalId: articleData.id,
                source: articleData.source || 'n8n',
                publishedAt: new Date(articleData.publishedAt),
                status: 'published',
                authorId: articleData.authorId || null,
                metadata: articleData.metadata ? JSON.stringify(articleData.metadata) : null
              }
            });
            
            logger.info('新文章已创建', { externalId: articleData.id, title: articleData.title });
          } else {
            logger.info('文章已存在，跳过', { externalId: articleData.id });
          }
        } catch (error) {
          logger.error('处理文章数据失败', { error: error.message, articleData });
        }
      }
    }
    
    // 更新webhook状态为成功
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'n8n',
        endpoint: '/webhooks/n8n/article',
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      },
      data: {
        status: 'processed'
      }
    });
    
    res.json({ success: true, message: '数据处理完成' });
    
  } catch (error) {
    logger.error('Webhook处理失败', { error: error.message, body: req.body });
    
    // 更新webhook状态为失败
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'n8n',
        endpoint: '/webhooks/n8n/article',
        status: 'received'
      },
      data: {
        status: 'failed',
        errorMessage: error.message
      }
    });
    
    res.status(500).json({ success: false, error: error.message });
  }
}));

// 市场数据webhook
router.post('/market-data', asyncHandler(async (req, res) => {
  const { symbol, data, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: 'market-data',
        endpoint: '/webhooks/market-data',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    if (symbol && data) {
      // 更新或创建市场数据
      await prisma.marketData.upsert({
        where: {
          symbol: symbol
        },
        update: {
          price: data.price,
          change: data.change,
          changePercent: data.changePercent,
          volume: data.volume,
          marketCap: data.marketCap,
          data: JSON.stringify(data),
          updatedAt: new Date()
        },
        create: {
          symbol: symbol,
          price: data.price,
          change: data.change,
          changePercent: data.changePercent,
          volume: data.volume,
          marketCap: data.marketCap,
          data: JSON.stringify(data)
        }
      });
      
      logger.info('市场数据已更新', { symbol, price: data.price });
    }
    
    res.json({ success: true, message: '市场数据更新完成' });
    
  } catch (error) {
    logger.error('市场数据webhook处理失败', { error: error.message, body: req.body });
    res.status(500).json({ success: false, error: error.message });
  }
}));

// AI分析结果webhook
router.post('/ai-analysis', asyncHandler(async (req, res) => {
  const { articleId, analysisData, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: 'ai-analysis',
        endpoint: '/webhooks/ai-analysis',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    if (articleId && analysisData) {
      // 创建AI分析记录
      await prisma.analysis.create({
        data: {
          articleId: articleId,
          type: 'ai_generated',
          content: analysisData.content,
          summary: analysisData.summary,
          recommendation: analysisData.recommendation,
          confidence: analysisData.confidence,
          tags: analysisData.tags || [],
          metadata: JSON.stringify(analysisData.metadata || {}),
          status: 'published'
        }
      });
      
      logger.info('AI分析已创建', { articleId, recommendation: analysisData.recommendation });
    }
    
    res.json({ success: true, message: 'AI分析处理完成' });
    
  } catch (error) {
    logger.error('AI分析webhook处理失败', { error: error.message, body: req.body });
    res.status(500).json({ success: false, error: error.message });
  }
}));

// 获取webhook日志
router.get('/logs', asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, source, status } = req.query;
  
  const where = {};
  if (source) where.source = source;
  if (status) where.status = status;
  
  const logs = await prisma.webhookLog.findMany({
    where,
    orderBy: {
      timestamp: 'desc'
    },
    skip: (parseInt(page) - 1) * parseInt(limit),
    take: parseInt(limit)
  });
  
  const total = await prisma.webhookLog.count({ where });
  
  res.json({
    logs,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit))
    }
  });
}));

// 数字货币新闻专用webhook
router.post('/crypto/news', asyncHandler(async (req, res) => {
  const { source, data, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: source || 'crypto-news',
        endpoint: '/webhooks/crypto/news',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    // 处理数字货币新闻数据
    if (data && data.articles) {
      for (const articleData of data.articles) {
        try {
          // 检查文章是否已存在
          const existingArticle = await prisma.article.findFirst({
            where: {
              OR: [
                { externalId: articleData.id },
                { url: articleData.url }
              ]
            }
          });
          
          if (!existingArticle) {
            // 根据发布时间定时判断是否立即发布
            const publishInfo = determinePublishTime('crypto-expert-insight', new Date(articleData.publishedAt));
            
            // 创建新数字货币新闻
            await prisma.article.create({
              data: {
                title: articleData.title,
                content: articleData.content,
                summary: articleData.summary,
                slug: generateSlug(articleData.title),
                url: articleData.url,
                externalId: articleData.id,
                source: articleData.source || 'crypto-news',
                category: 'crypto-news', // 固定分类
                subcategory: articleData.subcategory || '市場動向',
                symbol: articleData.symbol, // BTC, ETH等
                publishedAt: publishInfo.publishedAt || new Date(articleData.publishedAt),
                status: publishInfo.status, // 'published' 或 'scheduled'
                authorId: articleData.authorId || null,
                metadata: articleData.metadata ? JSON.stringify({
                  ...JSON.parse(articleData.metadata || '{}'),
                  scheduledFor: publishInfo.scheduledFor,
                  publishSchedule: publishInfo.status
                }) : JSON.stringify({
                  scheduledFor: publishInfo.scheduledFor,
                  publishSchedule: publishInfo.status
                })
              }
            });
            
            const statusMsg = publishInfo.status === 'published' ? '已发布' : `已计划发布`;
            logger.info('新数字货币新闻已创建', { 
              externalId: articleData.id, 
              title: articleData.title,
              symbol: articleData.symbol,
              status: statusMsg,
              scheduledFor: publishInfo.scheduledFor
            });
          } else {
            logger.info('数字货币新闻已存在，跳过', { externalId: articleData.id });
          }
        } catch (error) {
          logger.error('处理数字货币新闻数据失败', { error: error.message, articleData });
        }
      }
    }
    
    // 更新webhook状态为成功
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'crypto-news',
        endpoint: '/webhooks/crypto/news',
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      },
      data: {
        status: 'processed'
      }
    });
    
    res.json({ success: true, message: '数字货币新闻处理完成', category: 'crypto-news' });
    
  } catch (error) {
    logger.error('数字货币新闻webhook处理失败', { error: error.message, body: req.body });
    
    // 更新webhook状态为失败
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'crypto-news',
        endpoint: '/webhooks/crypto/news',
        status: 'received'
      },
      data: {
        status: 'failed',
        errorMessage: error.message
      }
    });
    
    res.status(500).json({ success: false, error: error.message });
  }
}));

// 股票新闻专用webhook
router.post('/stock/news', asyncHandler(async (req, res) => {
  const { source, data, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: source || 'stock-news',
        endpoint: '/webhooks/stock/news',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    // 处理股票新闻数据
    if (data && data.articles) {
      for (const articleData of data.articles) {
        try {
          // 检查文章是否已存在
          const existingArticle = await prisma.article.findFirst({
            where: {
              OR: [
                { externalId: articleData.id },
                { url: articleData.url }
              ]
            }
          });
          
          if (!existingArticle) {
            // 根据发布时间定时判断是否立即发布
            const publishInfo = determinePublishTime('stock-expert-insight', new Date(articleData.publishedAt));
            
            // 生成slug
            const slug = generateSlug(articleData.title);
            
            // 创建新股票新闻
            await prisma.article.create({
              data: {
                title: articleData.title,
                content: articleData.content,
                summary: articleData.summary,
                slug: slug,
                url: articleData.url,
                externalId: articleData.id,
                source: articleData.source || 'stock-news',
                category: 'stock-news', // 固定分类
                subcategory: articleData.subcategory || '企業財報',
                symbol: articleData.symbol, // AAPL, 7203等
                sector: articleData.sector, // 行业分类
                companyName: articleData.companyName, // 公司名称
                publishedAt: publishInfo.publishedAt || new Date(articleData.publishedAt),
                status: publishInfo.status, // 'published' 或 'scheduled'
                authorId: articleData.authorId || null,
                metadata: articleData.metadata ? JSON.stringify({
                  ...JSON.parse(articleData.metadata || '{}'),
                  scheduledFor: publishInfo.scheduledFor,
                  publishSchedule: publishInfo.status
                }) : JSON.stringify({
                  scheduledFor: publishInfo.scheduledFor,
                  publishSchedule: publishInfo.status
                })
              }
            });
            
            const statusMsg = publishInfo.status === 'published' ? '已发布' : `已计划发布`;
            logger.info('新股票新闻已创建', { 
              externalId: articleData.id, 
              title: articleData.title,
              symbol: articleData.symbol,
              companyName: articleData.companyName,
              status: statusMsg,
              scheduledFor: publishInfo.scheduledFor
            });
          } else {
            logger.info('股票新闻已存在，跳过', { externalId: articleData.id });
          }
        } catch (error) {
          logger.error('处理股票新闻数据失败', { error: error.message, articleData });
        }
      }
    }
    
    // 更新webhook状态为成功
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'stock-news',
        endpoint: '/webhooks/stock/news',
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      },
      data: {
        status: 'processed'
      }
    });
    
    res.json({ success: true, message: '股票新闻处理完成', category: 'stock-news' });
    
  } catch (error) {
    logger.error('股票新闻webhook处理失败', { error: error.message, body: req.body });
    
    // 更新webhook状态为失败
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'stock-news',
        endpoint: '/webhooks/stock/news',
        status: 'received'
      },
      data: {
        status: 'failed',
        errorMessage: error.message
      }
    });
    
    res.status(500).json({ success: false, error: error.message });
  }
}));

// 分析报告专用webhook
router.post('/analysis', asyncHandler(async (req, res) => {
  const { source, data, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: source || 'analysis',
        endpoint: '/webhooks/analysis',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    // 处理分析报告数据
    if (data && data.analyses) {
      for (const analysisData of data.analyses) {
        try {
          // 检查分析报告是否已存在
          const existingAnalysis = await prisma.analysis.findFirst({
            where: {
              OR: [
                { externalId: analysisData.id },
                { 
                  AND: [
                    { symbol: analysisData.symbol },
                    { title: analysisData.title },
                    { publishedAt: new Date(analysisData.publishedAt) }
                  ]
                }
              ]
            }
          });
          
          if (!existingAnalysis) {
            // 创建新分析报告
            await prisma.analysis.create({
              data: {
                title: analysisData.title,
                content: analysisData.content,
                summary: analysisData.summary,
                type: analysisData.type || 'crypto-analysis',
                symbol: analysisData.symbol,
                symbolName: analysisData.symbolName,
                recommendation: analysisData.recommendation,
                priceTarget: analysisData.priceTarget ? parseFloat(analysisData.priceTarget) : null,
                currentPrice: analysisData.currentPrice ? parseFloat(analysisData.currentPrice) : null,
                targetDate: analysisData.targetDate ? new Date(analysisData.targetDate) : null,
                confidence: analysisData.confidence,
                riskLevel: analysisData.riskLevel,
                technicalIndicators: analysisData.technicalIndicators ? JSON.stringify(analysisData.technicalIndicators) : null,
                authorId: analysisData.authorId || 'cmgtdbtou0002v3cy0sp1g7yw', // 使用默认的AI分析师ID
                aiModel: analysisData.aiModel,
                dataSource: analysisData.dataSource || [],
                marketCap: analysisData.marketCap ? parseFloat(analysisData.marketCap) : null,
                volume24h: analysisData.volume24h ? parseFloat(analysisData.volume24h) : null,
                priceChange24h: analysisData.priceChange24h ? parseFloat(analysisData.priceChange24h) : null,
                publishedAt: new Date(analysisData.publishedAt),
                status: 'active',
                featured: analysisData.featured || false,
                externalId: analysisData.id,
                analysisData: JSON.stringify(analysisData.metadata || {})
              }
            });
            
            logger.info('新分析报告已创建', { 
              externalId: analysisData.id, 
              title: analysisData.title,
              symbol: analysisData.symbol,
              type: analysisData.type 
            });
          } else {
            logger.info('分析报告已存在，跳过', { externalId: analysisData.id });
          }
        } catch (error) {
          logger.error('处理分析报告数据失败', { error: error.message, analysisData });
        }
      }
    }
    
    // 更新webhook状态为成功
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'analysis',
        endpoint: '/webhooks/analysis',
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      },
      data: {
        status: 'processed'
      }
    });
    
    res.json({ success: true, message: '分析报告处理完成', type: 'analysis' });
    
  } catch (error) {
    logger.error('分析报告webhook处理失败', { error: error.message, body: req.body });
    
    // 更新webhook状态为失败
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'analysis',
        endpoint: '/webhooks/analysis',
        status: 'received'
      },
      data: {
        status: 'failed',
        errorMessage: error.message
      }
    });
    
    res.status(500).json({ success: false, error: error.message });
  }
}));

// 数字货币专家解读专用webhook
router.post('/crypto/expert', asyncHandler(async (req, res) => {
  const { source, data, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: source || 'crypto-expert',
        endpoint: '/webhooks/crypto/expert',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    // 处理数字货币专家解读数据
    if (data && data.analyses) {
      for (const analysisData of data.analyses) {
        try {
          // 检查分析报告是否已存在
          const existingAnalysis = await prisma.analysis.findFirst({
            where: {
              OR: [
                { externalId: analysisData.id },
                { 
                  AND: [
                    { symbol: analysisData.symbol },
                    { title: analysisData.title },
                    { publishedAt: new Date(analysisData.publishedAt) }
                  ]
                }
              ]
            }
          });
          
          if (!existingAnalysis) {
            // 创建新数字货币专家解读
            await prisma.analysis.create({
              data: {
                title: analysisData.title,
                content: analysisData.content,
                summary: analysisData.summary,
                type: 'crypto-analysis', // 固定为数字货币分析
                symbol: analysisData.symbol,
                symbolName: analysisData.symbolName,
                recommendation: analysisData.recommendation,
                priceTarget: analysisData.priceTarget ? parseFloat(analysisData.priceTarget) : null,
                currentPrice: analysisData.currentPrice ? parseFloat(analysisData.currentPrice) : null,
                targetDate: analysisData.targetDate ? new Date(analysisData.targetDate) : null,
                confidence: analysisData.confidence,
                riskLevel: analysisData.riskLevel,
                technicalIndicators: analysisData.technicalIndicators ? JSON.stringify(analysisData.technicalIndicators) : null,
                authorId: 'cmgtdbtou0002v3cy0sp1g7yw', // 使用默认的AI分析师ID
                aiModel: analysisData.aiModel,
                dataSource: analysisData.dataSource || [],
                marketCap: analysisData.marketCap ? parseFloat(analysisData.marketCap) : null,
                volume24h: analysisData.volume24h ? parseFloat(analysisData.volume24h) : null,
                priceChange24h: analysisData.priceChange24h ? parseFloat(analysisData.priceChange24h) : null,
                publishedAt: new Date(analysisData.publishedAt),
                status: 'active',
                featured: analysisData.featured || true, // 专家解读默认为特色
                externalId: analysisData.id,
                analysisData: JSON.stringify(analysisData.metadata || {})
              }
            });
            
            logger.info('新数字货币专家解读已创建', { 
              externalId: analysisData.id, 
              title: analysisData.title,
              symbol: analysisData.symbol,
              type: 'crypto-analysis' 
            });
          } else {
            logger.info('数字货币专家解读已存在，跳过', { externalId: analysisData.id });
          }
        } catch (error) {
          logger.error('处理数字货币专家解读数据失败', { error: error.message, analysisData });
        }
      }
    }
    
    // 更新webhook状态为成功
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'crypto-expert',
        endpoint: '/webhooks/crypto/expert',
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      },
      data: {
        status: 'processed'
      }
    });
    
    res.json({ success: true, message: '数字货币专家解读处理完成', type: 'crypto-expert' });
    
  } catch (error) {
    logger.error('数字货币专家解读webhook处理失败', { error: error.message, body: req.body });
    
    // 更新webhook状态为失败
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'crypto-expert',
        endpoint: '/webhooks/crypto/expert',
        status: 'received'
      },
      data: {
        status: 'failed',
        errorMessage: error.message
      }
    });
    
    res.status(500).json({ success: false, error: error.message });
  }
}));

// 股票专家解读专用webhook
router.post('/stock/expert', asyncHandler(async (req, res) => {
  const { source, data, timestamp } = req.body;
  
  try {
    // 记录webhook日志
    await prisma.webhookLog.create({
      data: {
        source: source || 'stock-expert',
        endpoint: '/webhooks/stock/expert',
        payload: JSON.stringify(req.body),
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      }
    });
    
    // 处理股票专家解读数据
    if (data && data.analyses) {
      for (const analysisData of data.analyses) {
        try {
          // 检查分析报告是否已存在
          const existingAnalysis = await prisma.analysis.findFirst({
            where: {
              OR: [
                { externalId: analysisData.id },
                { 
                  AND: [
                    { symbol: analysisData.symbol },
                    { title: analysisData.title },
                    { publishedAt: new Date(analysisData.publishedAt) }
                  ]
                }
              ]
            }
          });
          
          if (!existingAnalysis) {
            // 创建新股票专家解读
            await prisma.analysis.create({
              data: {
                title: analysisData.title,
                content: analysisData.content,
                summary: analysisData.summary,
                type: 'stock-analysis', // 固定为股票分析
                symbol: analysisData.symbol,
                symbolName: analysisData.symbolName,
                sector: analysisData.sector,
                companyName: analysisData.companyName,
                recommendation: analysisData.recommendation,
                priceTarget: analysisData.priceTarget ? parseFloat(analysisData.priceTarget) : null,
                currentPrice: analysisData.currentPrice ? parseFloat(analysisData.currentPrice) : null,
                targetDate: analysisData.targetDate ? new Date(analysisData.targetDate) : null,
                confidence: analysisData.confidence,
                riskLevel: analysisData.riskLevel,
                technicalIndicators: analysisData.technicalIndicators ? JSON.stringify(analysisData.technicalIndicators) : null,
                authorId: 'cmgtdbtou0002v3cy0sp1g7yw', // 使用默认的AI分析师ID
                aiModel: analysisData.aiModel,
                dataSource: analysisData.dataSource || [],
                marketCap: analysisData.marketCap ? parseFloat(analysisData.marketCap) : null,
                volume24h: analysisData.volume24h ? parseFloat(analysisData.volume24h) : null,
                priceChange24h: analysisData.priceChange24h ? parseFloat(analysisData.priceChange24h) : null,
                publishedAt: new Date(analysisData.publishedAt),
                status: 'active',
                featured: analysisData.featured || true, // 专家解读默认为特色
                externalId: analysisData.id,
                analysisData: JSON.stringify(analysisData.metadata || {})
              }
            });
            
            logger.info('新股票专家解读已创建', { 
              externalId: analysisData.id, 
              title: analysisData.title,
              symbol: analysisData.symbol,
              type: 'stock-analysis' 
            });
          } else {
            logger.info('股票专家解读已存在，跳过', { externalId: analysisData.id });
          }
        } catch (error) {
          logger.error('处理股票专家解读数据失败', { error: error.message, analysisData });
        }
      }
    }
    
    // 更新webhook状态为成功
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'stock-expert',
        endpoint: '/webhooks/stock/expert',
        status: 'received',
        timestamp: new Date(timestamp || Date.now())
      },
      data: {
        status: 'processed'
      }
    });
    
    res.json({ success: true, message: '股票专家解读处理完成', type: 'stock-expert' });
    
  } catch (error) {
    logger.error('股票专家解读webhook处理失败', { error: error.message, body: req.body });
    
    // 更新webhook状态为失败
    await prisma.webhookLog.updateMany({
      where: {
        source: source || 'stock-expert',
        endpoint: '/webhooks/stock/expert',
        status: 'received'
      },
      data: {
        status: 'failed',
        errorMessage: error.message
      }
    });
    
    res.status(500).json({ success: false, error: error.message });
  }
}));

export default router;