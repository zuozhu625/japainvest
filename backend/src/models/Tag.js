import { getPrismaClient } from '../config/database.js';
import { logger } from '../utils/logger.js';

const prisma = getPrismaClient();

export class TagModel {
  // 创建标签
  static async create(data) {
    try {
      const tag = await prisma.tag.create({
        data: {
          ...data,
          slug: data.slug || this.generateSlug(data.name),
        },
      });

      logger.info(`Tag created: ${tag.id}`);
      return tag;
    } catch (error) {
      logger.error('Error creating tag:', error);
      throw error;
    }
  }

  // 获取标签列表
  static async findMany(options = {}) {
    try {
      const {
        page = 1,
        limit = 50,
        category,
        search,
        sortBy = 'articleCount',
        sortOrder = 'desc',
      } = options;

      const skip = (page - 1) * limit;
      const where = {};

      if (category) where.category = category;
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [tags, total] = await Promise.all([
        prisma.tag.findMany({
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
              },
              orderBy: { publishedAt: 'desc' },
              take: 3,
            },
          },
        }),
        prisma.tag.count({ where }),
      ]);

      return {
        tags,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error('Error finding tags:', error);
      throw error;
    }
  }

  // 根据ID获取标签
  static async findById(id) {
    try {
      const tag = await prisma.tag.findUnique({
        where: { id },
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              summary: true,
              category: true,
              imageUrl: true,
              publishedAt: true,
              viewCount: true,
              readingTime: true,
              author: {
                select: {
                  id: true,
                  name: true,
                  avatar: true,
                  verified: true,
                },
              },
            },
            orderBy: { publishedAt: 'desc' },
          },
        },
      });

      return tag;
    } catch (error) {
      logger.error('Error finding tag by ID:', error);
      throw error;
    }
  }

  // 根据slug获取标签
  static async findBySlug(slug) {
    try {
      const tag = await prisma.tag.findUnique({
        where: { slug },
        include: {
          articles: {
            where: { status: 'published' },
            select: {
              id: true,
              title: true,
              slug: true,
              summary: true,
              category: true,
              imageUrl: true,
              publishedAt: true,
              viewCount: true,
              readingTime: true,
              author: {
                select: {
                  id: true,
                  name: true,
                  avatar: true,
                  verified: true,
                },
              },
            },
            orderBy: { publishedAt: 'desc' },
          },
        },
      });

      return tag;
    } catch (error) {
      logger.error('Error finding tag by slug:', error);
      throw error;
    }
  }

  // 根据名称获取标签
  static async findByName(name) {
    try {
      const tag = await prisma.tag.findUnique({
        where: { name },
      });

      return tag;
    } catch (error) {
      logger.error('Error finding tag by name:', error);
      throw error;
    }
  }

  // 更新标签
  static async update(id, data) {
    try {
      const tag = await prisma.tag.update({
        where: { id },
        data,
      });

      logger.info(`Tag updated: ${id}`);
      return tag;
    } catch (error) {
      logger.error('Error updating tag:', error);
      throw error;
    }
  }

  // 删除标签
  static async delete(id) {
    try {
      // 检查是否有关联的文章
      const articleCount = await prisma.article.count({
        where: {
          tags: {
            some: { id },
          },
        },
      });

      if (articleCount > 0) {
        throw new Error('Cannot delete tag with associated articles');
      }

      await prisma.tag.delete({
        where: { id },
      });

      logger.info(`Tag deleted: ${id}`);
      return true;
    } catch (error) {
      logger.error('Error deleting tag:', error);
      throw error;
    }
  }

  // 获取热门标签
  static async getPopular(limit = 20) {
    try {
      const tags = await prisma.tag.findMany({
        where: {
          articleCount: {
            gt: 0,
          },
        },
        take: limit,
        orderBy: { articleCount: 'desc' },
      });

      return tags;
    } catch (error) {
      logger.error('Error getting popular tags:', error);
      throw error;
    }
  }

  // 根据分类获取标签
  static async getByCategory(category, limit = 50) {
    try {
      const tags = await prisma.tag.findMany({
        where: { category },
        take: limit,
        orderBy: { articleCount: 'desc' },
      });

      return tags;
    } catch (error) {
      logger.error('Error getting tags by category:', error);
      throw error;
    }
  }

  // 搜索标签
  static async search(query, limit = 20) {
    try {
      const tags = await prisma.tag.findMany({
        where: {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: { articleCount: 'desc' },
      });

      return tags;
    } catch (error) {
      logger.error('Error searching tags:', error);
      throw error;
    }
  }

  // 获取或创建标签
  static async findOrCreate(name, data = {}) {
    try {
      let tag = await this.findByName(name);
      
      if (!tag) {
        tag = await this.create({
          name,
          slug: this.generateSlug(name),
          ...data,
        });
      }

      return tag;
    } catch (error) {
      logger.error('Error finding or creating tag:', error);
      throw error;
    }
  }

  // 批量获取或创建标签
  static async findOrCreateMany(tagNames) {
    try {
      const tags = [];
      
      for (const name of tagNames) {
        const tag = await this.findOrCreate(name);
        tags.push(tag);
      }

      return tags;
    } catch (error) {
      logger.error('Error finding or creating tags:', error);
      throw error;
    }
  }

  // 更新标签文章数量
  static async updateArticleCount(tagId) {
    try {
      const articleCount = await prisma.article.count({
        where: {
          status: 'published',
          tags: {
            some: { id: tagId },
          },
        },
      });

      await prisma.tag.update({
        where: { id: tagId },
        data: { articleCount },
      });

      return articleCount;
    } catch (error) {
      logger.error('Error updating tag article count:', error);
      throw error;
    }
  }

  // 批量更新所有标签的文章数量
  static async updateAllArticleCounts() {
    try {
      const tags = await prisma.tag.findMany({
        select: { id: true },
      });

      const updatePromises = tags.map(tag => this.updateArticleCount(tag.id));
      await Promise.all(updatePromises);

      logger.info(`Updated article counts for ${tags.length} tags`);
      return tags.length;
    } catch (error) {
      logger.error('Error updating all tag article counts:', error);
      throw error;
    }
  }

  // 获取标签统计信息
  static async getStats() {
    try {
      const [
        totalTags,
        activeTags,
        avgArticlesPerTag,
        categoryStats,
      ] = await Promise.all([
        prisma.tag.count(),
        prisma.tag.count({
          where: {
            articleCount: {
              gt: 0,
            },
          },
        }),
        prisma.tag.aggregate({
          _avg: { articleCount: true },
        }),
        prisma.tag.groupBy({
          by: ['category'],
          where: {
            category: { not: null },
          },
          _count: { category: true },
        }),
      ]);

      return {
        totalTags,
        activeTags,
        inactiveTags: totalTags - activeTags,
        avgArticlesPerTag: Math.round(avgArticlesPerTag._avg.articleCount || 0),
        categoryDistribution: categoryStats.map(stat => ({
          category: stat.category,
          count: stat._count.category,
        })),
      };
    } catch (error) {
      logger.error('Error getting tag stats:', error);
      throw error;
    }
  }

  // 生成slug
  static generateSlug(name) {
    return name
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 50);
  }

  // 获取相关标签
  static async getRelated(tagId, limit = 10) {
    try {
      // 获取与当前标签共同出现在文章中的其他标签
      const relatedTags = await prisma.$queryRaw`
        SELECT t.*, COUNT(*) as co_occurrence
        FROM "tags" t
        JOIN "_ArticleTags" at1 ON t.id = at1."B"
        JOIN "_ArticleTags" at2 ON at1."A" = at2."A"
        WHERE at2."B" = ${tagId} AND t.id != ${tagId}
        GROUP BY t.id
        ORDER BY co_occurrence DESC, t."articleCount" DESC
        LIMIT ${limit}
      `;

      return relatedTags;
    } catch (error) {
      logger.error('Error getting related tags:', error);
      throw error;
    }
  }
}

export default TagModel;