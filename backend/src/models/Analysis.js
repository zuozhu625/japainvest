import { getPrismaClient } from '../config/database.js';
import { logger } from '../utils/logger.js';

const prisma = getPrismaClient();

export class AnalysisModel {
  // 创建分析报告
  static async create(data) {
    try {
      const analysis = await prisma.analysis.create({
        data,
        include: {
          author: {
            select: {
              id: true,
              name: true,
              avatar: true,
              title: true,
              verified: true,
            },
          },
        },
      });

      logger.info(`Analysis created: ${analysis.id}`);
      return analysis;
    } catch (error) {
      logger.error('Error creating analysis:', error);
      throw error;
    }
  }

  // 获取分析报告列表
  static async findMany(options = {}) {
    try {
      const {
        page = 1,
        limit = 10,
        type,
        symbol,
        recommendation,
        status = 'active',
        featured,
        authorId,
        sortBy = 'publishedAt',
        sortOrder = 'desc',
      } = options;

      const skip = (page - 1) * limit;
      const where = { status };

      if (type) where.type = type;
      if (symbol) where.symbol = symbol;
      if (recommendation) where.recommendation = recommendation;
      if (featured !== undefined) where.featured = featured;
      if (authorId) where.authorId = authorId;

      const [analyses, total] = await Promise.all([
        prisma.analysis.findMany({
          where,
          skip,
          take: limit,
          orderBy: { [sortBy]: sortOrder },
          include: {
            author: {
              select: {
                id: true,
                name: true,
                avatar: true,
                title: true,
                verified: true,
              },
            },
          },
        }),
        prisma.analysis.count({ where }),
      ]);

      return {
        analyses,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error('Error finding analyses:', error);
      throw error;
    }
  }

  // 根据ID获取分析报告
  static async findById(id) {
    try {
      const analysis = await prisma.analysis.findUnique({
        where: { id },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              avatar: true,
              title: true,
              company: true,
              bio: true,
              verified: true,
              expertise: true,
            },
          },
        },
      });

      if (analysis) {
        // 增加浏览量
        await this.incrementViewCount(id);
      }

      return analysis;
    } catch (error) {
      logger.error('Error finding analysis by ID:', error);
      throw error;
    }
  }

  // 根据符号获取分析报告
  static async findBySymbol(symbol, options = {}) {
    try {
      const {
        limit = 10,
        type,
        recommendation,
        status = 'active',
      } = options;

      const where = { symbol, status };
      if (type) where.type = type;
      if (recommendation) where.recommendation = recommendation;

      const analyses = await prisma.analysis.findMany({
        where,
        take: limit,
        orderBy: { publishedAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              avatar: true,
              title: true,
              verified: true,
            },
          },
        },
      });

      return analyses;
    } catch (error) {
      logger.error('Error finding analyses by symbol:', error);
      throw error;
    }
  }

  // 更新分析报告
  static async update(id, data) {
    try {
      const analysis = await prisma.analysis.update({
        where: { id },
        data,
        include: {
          author: {
            select: {
              id: true,
              name: true,
              avatar: true,
              title: true,
              verified: true,
            },
          },
        },
      });

      logger.info(`Analysis updated: ${id}`);
      return analysis;
    } catch (error) {
      logger.error('Error updating analysis:', error);
      throw error;
    }
  }

  // 删除分析报告
  static async delete(id) {
    try {
      await prisma.analysis.delete({
        where: { id },
      });

      logger.info(`Analysis deleted: ${id}`);
      return true;
    } catch (error) {
      logger.error('Error deleting analysis:', error);
      throw error;
    }
  }

  // 增加浏览量
  static async incrementViewCount(id) {
    try {
      await prisma.analysis.update({
        where: { id },
        data: {
          viewCount: {
            increment: 1,
          },
        },
      });
    } catch (error) {
      logger.error('Error incrementing view count:', error);
    }
  }

  // 获取热门分析
  static async getPopular(limit = 10, type = null) {
    try {
      const where = {
        status: 'active',
        publishedAt: {
          not: null,
        },
      };

      if (type) {
        where.type = type;
      }

      const analyses = await prisma.analysis.findMany({
        where,
        take: limit,
        orderBy: [
          { viewCount: 'desc' },
          { publishedAt: 'desc' },
        ],
        include: {
          author: {
            select: {
              id: true,
              name: true,
              avatar: true,
              title: true,
              verified: true,
            },
          },
        },
      });

      return analyses;
    } catch (error) {
      logger.error('Error getting popular analyses:', error);
      throw error;
    }
  }

  // 获取最新分析
  static async getLatest(limit = 10, type = null) {
    try {
      const where = {
        status: 'active',
        publishedAt: {
          not: null,
        },
      };

      if (type) {
        where.type = type;
      }

      const analyses = await prisma.analysis.findMany({
        where,
        take: limit,
        orderBy: { publishedAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              avatar: true,
              title: true,
              verified: true,
            },
          },
        },
      });

      return analyses;
    } catch (error) {
      logger.error('Error getting latest analyses:', error);
      throw error;
    }
  }

  // 获取推荐统计
  static async getRecommendationStats(options = {}) {
    try {
      const { type, days = 30 } = options;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const where = {
        status: 'active',
        publishedAt: {
          gte: startDate,
        },
      };

      if (type) {
        where.type = type;
      }

      const stats = await prisma.analysis.groupBy({
        by: ['recommendation'],
        where,
        _count: {
          recommendation: true,
        },
      });

      const total = stats.reduce((sum, stat) => sum + stat._count.recommendation, 0);

      return stats.map(stat => ({
        recommendation: stat.recommendation,
        count: stat._count.recommendation,
        percentage: total > 0 ? ((stat._count.recommendation / total) * 100).toFixed(2) : 0,
      }));
    } catch (error) {
      logger.error('Error getting recommendation stats:', error);
      throw error;
    }
  }

  // 获取符号分析统计
  static async getSymbolStats(limit = 20) {
    try {
      const stats = await prisma.analysis.groupBy({
        by: ['symbol', 'symbolName'],
        where: {
          status: 'active',
          publishedAt: {
            not: null,
          },
        },
        _count: {
          symbol: true,
        },
        _avg: {
          confidence: true,
          viewCount: true,
        },
        orderBy: {
          _count: {
            symbol: 'desc',
          },
        },
        take: limit,
      });

      return stats.map(stat => ({
        symbol: stat.symbol,
        symbolName: stat.symbolName,
        analysisCount: stat._count.symbol,
        avgConfidence: stat._avg.confidence ? Math.round(stat._avg.confidence) : null,
        avgViews: stat._avg.viewCount ? Math.round(stat._avg.viewCount) : 0,
      }));
    } catch (error) {
      logger.error('Error getting symbol stats:', error);
      throw error;
    }
  }

  // 搜索分析报告
  static async search(query, options = {}) {
    try {
      const { limit = 10, type, recommendation } = options;
      
      const where = {
        status: 'active',
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { content: { contains: query, mode: 'insensitive' } },
          { summary: { contains: query, mode: 'insensitive' } },
          { symbol: { contains: query, mode: 'insensitive' } },
          { symbolName: { contains: query, mode: 'insensitive' } },
        ],
      };

      if (type) where.type = type;
      if (recommendation) where.recommendation = recommendation;

      const analyses = await prisma.analysis.findMany({
        where,
        take: limit,
        orderBy: { publishedAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              avatar: true,
              title: true,
              verified: true,
            },
          },
        },
      });

      return analyses;
    } catch (error) {
      logger.error('Error searching analyses:', error);
      throw error;
    }
  }

  // 获取AI分析统计
  static async getAIStats() {
    try {
      const [
        totalAnalyses,
        aiGeneratedCount,
        avgConfidence,
        modelStats,
      ] = await Promise.all([
        prisma.analysis.count({
          where: { status: 'active' },
        }),
        prisma.analysis.count({
          where: {
            status: 'active',
            aiModel: { not: null },
          },
        }),
        prisma.analysis.aggregate({
          where: {
            status: 'active',
            confidence: { not: null },
          },
          _avg: { confidence: true },
        }),
        prisma.analysis.groupBy({
          by: ['aiModel'],
          where: {
            status: 'active',
            aiModel: { not: null },
          },
          _count: { aiModel: true },
        }),
      ]);

      return {
        totalAnalyses,
        aiGeneratedCount,
        aiPercentage: totalAnalyses > 0 ? 
          ((aiGeneratedCount / totalAnalyses) * 100).toFixed(2) : 0,
        avgConfidence: avgConfidence._avg.confidence ? 
          Math.round(avgConfidence._avg.confidence) : null,
        modelDistribution: modelStats.map(stat => ({
          model: stat.aiModel,
          count: stat._count.aiModel,
        })),
      };
    } catch (error) {
      logger.error('Error getting AI stats:', error);
      throw error;
    }
  }

  // 获取性能分析
  static async getPerformanceAnalysis(symbol, days = 90) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const analyses = await prisma.analysis.findMany({
        where: {
          symbol,
          status: 'active',
          recommendation: { not: null },
          priceTarget: { not: null },
          currentPrice: { not: null },
          publishedAt: {
            gte: startDate,
          },
        },
        select: {
          id: true,
          recommendation: true,
          priceTarget: true,
          currentPrice: true,
          confidence: true,
          publishedAt: true,
          targetDate: true,
        },
        orderBy: { publishedAt: 'desc' },
      });

      // 这里可以添加更复杂的性能分析逻辑
      // 比如计算预测准确率、收益率等

      return {
        symbol,
        period: `${days} days`,
        totalPredictions: analyses.length,
        analyses: analyses.slice(0, 10), // 返回最近10个分析
      };
    } catch (error) {
      logger.error('Error getting performance analysis:', error);
      throw error;
    }
  }

  // 获取相关分析
  static async getRelated(analysisId, type) {
    try {
      const analysis = await prisma.analysis.findUnique({
        where: { id: analysisId },
        select: { symbol: true, type: true }
      });

      if (!analysis) return [];

      const relatedAnalyses = await prisma.analysis.findMany({
        where: {
          AND: [
            { id: { not: analysisId } },
            { symbol: analysis.symbol },
            { type: type || analysis.type },
            { status: 'active' }
          ]
        },
        take: 5,
        orderBy: { publishedAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              title: true,
            }
          }
        }
      });

      return relatedAnalyses;
    } catch (error) {
      logger.error('Error getting related analyses:', error);
      throw error;
    }
  }

  // 增加浏览量
  static async incrementViewCount(id) {
    try {
      await prisma.analysis.update({
        where: { id },
        data: {
          viewCount: {
            increment: 1
          }
        }
      });
    } catch (error) {
      logger.error('Error incrementing view count:', error);
      // 不抛出错误，避免影响主要功能
    }
  }

  // 获取统计信息
  static async getStats(options = {}) {
    try {
      const { type, symbol, sector, period = '30d' } = options;
      
      // 计算日期范围
      const days = parseInt(period.replace('d', ''));
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const where = {
        publishedAt: {
          gte: startDate
        }
      };

      if (type) where.type = type;
      if (symbol) where.symbol = symbol;
      if (sector) where.sector = sector;

      const [total, cryptoCount, stockCount, recommendations] = await Promise.all([
        prisma.analysis.count({ where }),
        prisma.analysis.count({ where: { ...where, type: 'crypto-analysis' } }),
        prisma.analysis.count({ where: { ...where, type: 'stock-analysis' } }),
        prisma.analysis.groupBy({
          by: ['recommendation'],
          where,
          _count: true
        })
      ]);

      // 获取热门交易符号
      const topSymbols = await prisma.analysis.groupBy({
        by: ['symbol'],
        where,
        _count: true,
        orderBy: {
          _count: {
            symbol: 'desc'
          }
        },
        take: 10
      });

      // 计算平均置信度
      const avgConfidence = await prisma.analysis.aggregate({
        where,
        _avg: {
          confidence: true
        }
      });

      return {
        total,
        cryptoAnalysis: cryptoCount,
        stockAnalysis: stockCount,
        recommendations: recommendations.reduce((acc, rec) => {
          acc[rec.recommendation] = rec._count;
          return acc;
        }, {}),
        topSymbols: topSymbols.map(item => ({
          symbol: item.symbol,
          count: item._count
        })),
        avgConfidence: avgConfidence._avg.confidence || 0,
        period: `${days}d`
      };
    } catch (error) {
      logger.error('Error getting analysis stats:', error);
      throw error;
    }
  }

  // 获取分析师表现
  static async getPerformance(options = {}) {
    try {
      const { authorId, type, period = '30d' } = options;
      
      const days = parseInt(period.replace('d', ''));
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const where = {
        authorId,
        publishedAt: {
          gte: startDate
        }
      };

      if (type) where.type = type;

      const [analyses, avgConfidence, recommendations] = await Promise.all([
        prisma.analysis.findMany({
          where,
          orderBy: { publishedAt: 'desc' },
          take: 10
        }),
        prisma.analysis.aggregate({
          where,
          _avg: { confidence: true }
        }),
        prisma.analysis.groupBy({
          by: ['recommendation'],
          where,
          _count: true
        })
      ]);

      return {
        authorId,
        totalAnalyses: analyses.length,
        avgConfidence: avgConfidence._avg.confidence || 0,
        recommendations: recommendations.reduce((acc, rec) => {
          acc[rec.recommendation] = rec._count;
          return acc;
        }, {}),
        recentAnalyses: analyses,
        period: `${days}d`
      };
    } catch (error) {
      logger.error('Error getting analyst performance:', error);
      throw error;
    }
  }

  // 获取预测准确率
  static async getAccuracy(options = {}) {
    try {
      const { type, symbol, sector, period = '30d' } = options;
      
      const days = parseInt(period.replace('d', ''));
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const where = {
        publishedAt: {
          gte: startDate
        },
        recommendation: {
          not: null
        }
      };

      if (type) where.type = type;
      if (symbol) where.symbol = symbol;
      if (sector) where.sector = sector;

      // 这里需要根据实际价格变化来计算准确率
      // 目前返回基础统计数据
      const analyses = await prisma.analysis.findMany({
        where,
        select: {
          id: true,
          symbol: true,
          recommendation: true,
          priceTarget: true,
          currentPrice: true,
          publishedAt: true
        },
        orderBy: { publishedAt: 'desc' }
      });

      return {
        totalPredictions: analyses.length,
        byRecommendation: analyses.reduce((acc, analysis) => {
          if (!acc[analysis.recommendation]) {
            acc[analysis.recommendation] = 0;
          }
          acc[analysis.recommendation]++;
          return acc;
        }, {}),
        avgConfidence: 75, // 这里需要根据实际数据计算
        period: `${days}d`
      };
    } catch (error) {
      logger.error('Error getting prediction accuracy:', error);
      throw error;
    }
  }
}

export default AnalysisModel;