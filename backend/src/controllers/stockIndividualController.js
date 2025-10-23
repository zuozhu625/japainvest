import { getPrismaClient } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

const prisma = getPrismaClient();

// 获取个股分析列表
export const getStockIndividualAnalysisList = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    symbol,
    market,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const pageNum = parseInt(page);
  const limitNum = Math.min(parseInt(limit), 50);
  const skip = (pageNum - 1) * limitNum;

  // 构建查询条件
  const where = {
    // 不过滤状态，显示所有记录
  };

  if (symbol) {
    where.symbol = symbol;
  }

  if (market) {
    where.market = market;
  }

  // 构建排序
  const orderBy = {};
  orderBy[sortBy] = sortOrder;

  try {
    // 获取数据和总数
    const [analyses, total] = await Promise.all([
      prisma.stockIndividualAnalysis.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
        include: {
          author: {
            select: {
              id: true,
              name: true,
              title: true,
              verified: true
            }
          }
        }
      }),
      prisma.stockIndividualAnalysis.count({ where })
    ]);

    const totalPages = Math.ceil(total / limitNum);

    res.json({
      success: true,
      data: analyses,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalItems: total,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });

  } catch (error) {
    logger.error('获取个股分析列表失败:', error);
    throw error;
  }
});

// 获取单个个股分析详情
export const getStockIndividualAnalysisById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const analysis = await prisma.stockIndividualAnalysis.findUnique({
    where: { id },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          title: true,
          verified: true,
          bio: true
        }
      }
    }
  });

  if (!analysis) {
    return res.status(404).json({
      success: false,
      error: '分析报告未找到'
    });
  }

  // 增加浏览量
  await prisma.stockIndividualAnalysis.update({
    where: { id },
    data: { viewCount: { increment: 1 } }
  });

  res.json({
    success: true,
    data: analysis
  });
});
