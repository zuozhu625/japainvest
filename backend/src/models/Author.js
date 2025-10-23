import { getPrismaClient } from '../config/database.js';
import { logger } from '../utils/logger.js';

const prisma = getPrismaClient();

export class AuthorModel {
  // 创建作者
  static async create(data) {
    try {
      const author = await prisma.author.create({
        data,
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              publishedAt: true,
              viewCount: true,
            },
            orderBy: { publishedAt: 'desc' },
            take: 5,
          },
        },
      });

      logger.info(`Author created: ${author.id}`);
      return author;
    } catch (error) {
      logger.error('Error creating author:', error);
      throw error;
    }
  }

  // 获取作者列表
  static async findMany(options = {}) {
    try {
      const {
        page = 1,
        limit = 10,
        verified,
        search,
        sortBy = 'createdAt',
        sortOrder = 'desc',
      } = options;

      const skip = (page - 1) * limit;
      const where = {};

      if (verified !== undefined) where.verified = verified;
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { company: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [authors, total] = await Promise.all([
        prisma.author.findMany({
          where,
          skip,
          take: limit,
          orderBy: { [sortBy]: sortOrder },
          include: {
            articles: {
              where: { status: 'published' },
              select: {
                id: true,
                title: true,
                slug: true,
                publishedAt: true,
                viewCount: true,
              },
              orderBy: { publishedAt: 'desc' },
              take: 3,
            },
          },
        }),
        prisma.author.count({ where }),
      ]);

      return {
        authors,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error('Error finding authors:', error);
      throw error;
    }
  }

  // 根据ID获取作者
  static async findById(id) {
    try {
      const author = await prisma.author.findUnique({
        where: { id },
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              category: true,
              summary: true,
              imageUrl: true,
              publishedAt: true,
              viewCount: true,
              readingTime: true,
              tags: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  color: true,
                },
              },
            },
            orderBy: { publishedAt: 'desc' },
          },
        },
      });

      return author;
    } catch (error) {
      logger.error('Error finding author by ID:', error);
      throw error;
    }
  }

  // 根据邮箱获取作者
  static async findByEmail(email) {
    try {
      const author = await prisma.author.findUnique({
        where: { email },
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              publishedAt: true,
              viewCount: true,
            },
            orderBy: { publishedAt: 'desc' },
            take: 5,
          },
        },
      });

      return author;
    } catch (error) {
      logger.error('Error finding author by email:', error);
      throw error;
    }
  }

  // 更新作者
  static async update(id, data) {
    try {
      const author = await prisma.author.update({
        where: { id },
        data,
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              publishedAt: true,
              viewCount: true,
            },
            orderBy: { publishedAt: 'desc' },
            take: 5,
          },
        },
      });

      logger.info(`Author updated: ${id}`);
      return author;
    } catch (error) {
      logger.error('Error updating author:', error);
      throw error;
    }
  }

  // 删除作者
  static async delete(id) {
    try {
      // 检查是否有关联的文章
      const articleCount = await prisma.article.count({
        where: { authorId: id },
      });

      if (articleCount > 0) {
        throw new Error('Cannot delete author with existing articles');
      }

      await prisma.author.delete({
        where: { id },
      });

      logger.info(`Author deleted: ${id}`);
      return true;
    } catch (error) {
      logger.error('Error deleting author:', error);
      throw error;
    }
  }

  // 获取认证专家
  static async getVerifiedExperts(limit = 10) {
    try {
      const experts = await prisma.author.findMany({
        where: { verified: true },
        take: limit,
        orderBy: [
          { totalViews: 'desc' },
          { articleCount: 'desc' },
        ],
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              category: true,
              publishedAt: true,
              viewCount: true,
            },
            orderBy: { publishedAt: 'desc' },
            take: 3,
          },
        },
      });

      return experts;
    } catch (error) {
      logger.error('Error getting verified experts:', error);
      throw error;
    }
  }

  // 获取作者统计信息
  static async getStats(id) {
    try {
      const [
        totalArticles,
        publishedArticles,
        totalViews,
        avgViews,
        recentArticles,
        topArticles,
      ] = await Promise.all([
        prisma.article.count({
          where: { authorId: id },
        }),
        prisma.article.count({
          where: { authorId: id, status: 'published' },
        }),
        prisma.article.aggregate({
          where: { authorId: id, status: 'published' },
          _sum: { viewCount: true },
        }),
        prisma.article.aggregate({
          where: { authorId: id, status: 'published' },
          _avg: { viewCount: true },
        }),
        prisma.article.count({
          where: {
            authorId: id,
            status: 'published',
            publishedAt: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 最近30天
            },
          },
        }),
        prisma.article.findMany({
          where: { authorId: id, status: 'published' },
          select: {
            id: true,
            title: true,
            slug: true,
            viewCount: true,
            publishedAt: true,
          },
          orderBy: { viewCount: 'desc' },
          take: 5,
        }),
      ]);

      return {
        totalArticles,
        publishedArticles,
        totalViews: totalViews._sum.viewCount || 0,
        avgViews: Math.round(avgViews._avg.viewCount || 0),
        recentArticles,
        topArticles,
        engagementRate: publishedArticles > 0 ? 
          ((totalViews._sum.viewCount || 0) / publishedArticles).toFixed(2) : 0,
      };
    } catch (error) {
      logger.error('Error getting author stats:', error);
      throw error;
    }
  }

  // 获取作者的专业领域分布
  static async getExpertiseDistribution() {
    try {
      const authors = await prisma.author.findMany({
        where: { verified: true },
        select: { expertise: true },
      });

      const expertiseCount = {};
      authors.forEach(author => {
        if (author.expertise && Array.isArray(author.expertise)) {
          author.expertise.forEach(skill => {
            expertiseCount[skill] = (expertiseCount[skill] || 0) + 1;
          });
        }
      });

      return Object.entries(expertiseCount)
        .map(([skill, count]) => ({ skill, count }))
        .sort((a, b) => b.count - a.count);
    } catch (error) {
      logger.error('Error getting expertise distribution:', error);
      throw error;
    }
  }

  // 搜索作者
  static async search(query, options = {}) {
    try {
      const { limit = 10, verified } = options;
      
      const where = {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { bio: { contains: query, mode: 'insensitive' } },
          { company: { contains: query, mode: 'insensitive' } },
          { title: { contains: query, mode: 'insensitive' } },
          {
            expertise: {
              hasSome: [query],
            },
          },
        ],
      };

      if (verified !== undefined) {
        where.verified = verified;
      }

      const authors = await prisma.author.findMany({
        where,
        take: limit,
        orderBy: [
          { verified: 'desc' },
          { totalViews: 'desc' },
        ],
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              publishedAt: true,
              viewCount: true,
            },
            orderBy: { publishedAt: 'desc' },
            take: 3,
          },
        },
      });

      return authors;
    } catch (error) {
      logger.error('Error searching authors:', error);
      throw error;
    }
  }

  // 验证作者
  static async verify(id, verified = true) {
    try {
      const author = await prisma.author.update({
        where: { id },
        data: { verified },
      });

      logger.info(`Author ${verified ? 'verified' : 'unverified'}: ${id}`);
      return author;
    } catch (error) {
      logger.error('Error verifying author:', error);
      throw error;
    }
  }
}

export default AuthorModel;