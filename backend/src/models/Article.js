import { getPrismaClient } from '../config/database.js';
import { logger } from '../utils/logger.js';

const prisma = getPrismaClient();

export class ArticleModel {
  // 创建文章
  static async create(data) {
    try {
      const article = await prisma.article.create({
        data: {
          ...data,
          slug: data.slug || this.generateSlug(data.title),
          readingTime: data.readingTime || this.calculateReadingTime(data.content),
        },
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
          tags: true,
        },
      });

      // 更新作者文章数量
      await this.updateAuthorStats(data.authorId);

      logger.info(`Article created: ${article.id}`);
      return article;
    } catch (error) {
      logger.error('Error creating article:', error);
      throw error;
    }
  }

  // 获取文章列表
  static async findMany(options = {}) {
    try {
      const {
        page = 1,
        limit = 10,
        category,
        status = 'published',
        featured,
        authorId,
        search,
        sortBy = 'publishedAt',
        sortOrder = 'desc',
      } = options;

      const skip = (page - 1) * limit;
      const where = { status };

      if (category) where.category = category;
      if (featured !== undefined) where.featured = featured;
      if (authorId) where.authorId = authorId;
      if (search) {
        where.OR = [
          { title: { contains: search, mode: 'insensitive' } },
          { content: { contains: search, mode: 'insensitive' } },
          { summary: { contains: search, mode: 'insensitive' } },
        ];
      }

      // 构建排序条件 - 当publishedAt相同时，使用createdAt作为第二排序条件
      let orderBy;
      if (sortBy === 'publishedAt') {
        orderBy = [
          { publishedAt: sortOrder },
          { createdAt: 'desc' } // 作为第二排序条件，确保最新创建的文章在前
        ];
      } else {
        orderBy = { [sortBy]: sortOrder };
      }

      const [articles, total] = await Promise.all([
        prisma.article.findMany({
          where,
          skip,
          take: limit,
          orderBy,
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
            tags: true,
          },
        }),
        prisma.article.count({ where }),
      ]);

      return {
        articles,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error('Error finding articles:', error);
      throw error;
    }
  }

  // 根据ID获取文章
  static async findById(id) {
    try {
      const article = await prisma.article.findUnique({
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
              socialLinks: true,
            },
          },
          tags: true,
        },
      });

      if (article) {
        // 增加浏览量
        await this.incrementViewCount(id);
      }

      return article;
    } catch (error) {
      logger.error('Error finding article by ID:', error);
      throw error;
    }
  }

  // 根据slug获取文章
  static async findBySlug(slug) {
    try {
      const article = await prisma.article.findUnique({
        where: { slug },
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
              socialLinks: true,
            },
          },
          tags: true,
        },
      });

      if (article) {
        // 增加浏览量
        await this.incrementViewCount(article.id);
      }

      return article;
    } catch (error) {
      logger.error('Error finding article by slug:', error);
      throw error;
    }
  }

  // 更新文章
  static async update(id, data) {
    try {
      const article = await prisma.article.update({
        where: { id },
        data: {
          ...data,
          readingTime: data.content ? this.calculateReadingTime(data.content) : undefined,
        },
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
          tags: true,
        },
      });

      logger.info(`Article updated: ${id}`);
      return article;
    } catch (error) {
      logger.error('Error updating article:', error);
      throw error;
    }
  }

  // 删除文章
  static async delete(id) {
    try {
      const article = await prisma.article.findUnique({
        where: { id },
        select: { authorId: true },
      });

      if (!article) {
        throw new Error('Article not found');
      }

      await prisma.article.delete({
        where: { id },
      });

      // 更新作者统计
      await this.updateAuthorStats(article.authorId);

      logger.info(`Article deleted: ${id}`);
      return true;
    } catch (error) {
      logger.error('Error deleting article:', error);
      throw error;
    }
  }

  // 增加浏览量
  static async incrementViewCount(id) {
    try {
      await prisma.article.update({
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

  // 获取热门文章
  static async getPopular(limit = 10, category = null) {
    try {
      const where = {
        status: 'published',
        publishedAt: {
          not: null,
        },
      };

      if (category) {
        where.category = category;
      }

      const articles = await prisma.article.findMany({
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
          tags: true,
        },
      });

      return articles;
    } catch (error) {
      logger.error('Error getting popular articles:', error);
      throw error;
    }
  }

  // 获取相关文章
  static async getRelated(articleId, limit = 5) {
    try {
      const article = await prisma.article.findUnique({
        where: { id: articleId },
        select: { category: true, tags: { select: { id: true } } },
      });

      if (!article) {
        return [];
      }

      const tagIds = article.tags.map(tag => tag.id);

      const relatedArticles = await prisma.article.findMany({
        where: {
          id: { not: articleId },
          status: 'published',
          OR: [
            { category: article.category },
            {
              tags: {
                some: {
                  id: { in: tagIds },
                },
              },
            },
          ],
        },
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
          tags: true,
        },
      });

      return relatedArticles;
    } catch (error) {
      logger.error('Error getting related articles:', error);
      throw error;
    }
  }

  // 生成slug
  static generateSlug(title) {
    return title
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 100);
  }

  // 计算阅读时间
  static calculateReadingTime(content) {
    const wordsPerMinute = 200; // 平均阅读速度
    const wordCount = content.split(/\s+/).length;
    return Math.ceil(wordCount / wordsPerMinute);
  }

  // 更新作者统计
  static async updateAuthorStats(authorId) {
    try {
      const [articleCount, totalViews] = await Promise.all([
        prisma.article.count({
          where: { authorId, status: 'published' },
        }),
        prisma.article.aggregate({
          where: { authorId, status: 'published' },
          _sum: { viewCount: true },
        }),
      ]);

      await prisma.author.update({
        where: { id: authorId },
        data: {
          articleCount,
          totalViews: totalViews._sum.viewCount || 0,
        },
      });
    } catch (error) {
      logger.error('Error updating author stats:', error);
    }
  }
}

export default ArticleModel;