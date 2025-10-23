/**
 * 数字货币个股分析控制器
 */

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

/**
 * 获取数字货币个股分析列表
 */
async function getCryptoIndividualAnalysisList(req, res) {
  try {
    const { 
      page = 1, 
      limit = 20, 
      symbol,
      market,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    // 构建查询条件
    const where = {};
    
    if (symbol) {
      where.symbol = {
        contains: symbol,
        mode: 'insensitive'
      };
    }
    
    if (market) {
      where.market = market;
    }

    // 获取总数
    const totalCount = await prisma.cryptoIndividualAnalysis.count({ where });

    // 获取分析列表
    const analyses = await prisma.cryptoIndividualAnalysis.findMany({
      where,
      skip,
      take,
      orderBy: {
        [sortBy]: sortOrder
      },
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
    });

    // 格式化数据
    const formattedAnalyses = analyses.map(analysis => ({
      id: analysis.id,
      symbol: analysis.symbol,
      symbolName: analysis.symbolName,
      market: analysis.market,
      title: analysis.title,
      summary: analysis.summary,
      content: analysis.content,
      author: analysis.author,
      aiModel: analysis.aiModel,
      dataSource: analysis.dataSource,
      language: analysis.language,
      status: analysis.status,
      createdAt: analysis.createdAt,
      updatedAt: analysis.updatedAt,
      // 为前端兼容性添加的字段
      created_at: analysis.createdAt,
      view_count: 0, // 暂时固定为0，后续可以添加浏览量统计
      category: `${analysis.symbol} - ${analysis.market}市場`,
      slug: analysis.id,
      source: analysis.author?.name || 'AI 暗号通貨アナリスト'
    }));

    const totalPages = Math.ceil(totalCount / take);

    res.json({
      success: true,
      data: formattedAnalyses,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalCount,
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      }
    });

  } catch (error) {
    console.error('获取数字货币个股分析列表失败:', error);
    res.status(500).json({
      success: false,
      error: '获取数据失败',
      message: error.message
    });
  }
}

/**
 * 根据ID获取单个数字货币个股分析
 */
async function getCryptoIndividualAnalysisById(req, res) {
  try {
    const { id } = req.params;

    const analysis = await prisma.cryptoIndividualAnalysis.findUnique({
      where: { id },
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
    });

    if (!analysis) {
      return res.status(404).json({
        success: false,
        error: '分析报告不存在'
      });
    }

    // 格式化数据
    const formattedAnalysis = {
      id: analysis.id,
      symbol: analysis.symbol,
      symbolName: analysis.symbolName,
      market: analysis.market,
      title: analysis.title,
      summary: analysis.summary,
      content: analysis.content,
      author: analysis.author,
      aiModel: analysis.aiModel,
      dataSource: analysis.dataSource,
      language: analysis.language,
      status: analysis.status,
      createdAt: analysis.createdAt,
      updatedAt: analysis.updatedAt,
      // 为前端兼容性添加的字段
      created_at: analysis.createdAt,
      view_count: 0,
      category: `${analysis.symbol} - ${analysis.market}市場`,
      slug: analysis.id,
      source: analysis.author?.name || 'AI 暗号通貨アナリスト'
    };

    res.json({
      success: true,
      data: formattedAnalysis
    });

  } catch (error) {
    console.error('获取数字货币个股分析详情失败:', error);
    res.status(500).json({
      success: false,
      error: '获取数据失败',
      message: error.message
    });
  }
}

export {
  getCryptoIndividualAnalysisList,
  getCryptoIndividualAnalysisById
};
