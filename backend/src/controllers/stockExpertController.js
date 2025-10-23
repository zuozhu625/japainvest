/**
 * 股票专家分析控制器
 */

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

/**
 * 获取股票专家分析列表
 */
async function getStockExpertAnalysisList(req, res) {
  try {
    const { 
      page = 1, 
      limit = 20, 
      market,
      analysisType,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    // 构建查询条件
    const where = {};
    
    if (market) {
      where.market = market;
    }
    
    if (analysisType) {
      where.analysisType = analysisType;
    }

    // 获取总数
    const totalCount = await prisma.stockExpertAnalysis.count({ where });

    // 获取分析列表
    const analyses = await prisma.stockExpertAnalysis.findMany({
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
      analysisType: analysis.analysisType,
      market: analysis.market,
      title: analysis.title,
      summary: analysis.summary,
      content: analysis.content,
      symbols: analysis.symbols,
      sectors: analysis.sectors,
      timeframe: analysis.timeframe,
      marketOutlook: analysis.marketOutlook,
      keyInsights: analysis.keyInsights,
      recommendations: analysis.recommendations,
      riskFactors: analysis.riskFactors,
      indexLevel: analysis.indexLevel,
      indexChange: analysis.indexChange,
      totalVolume: analysis.totalVolume,
      technicalSummary: analysis.technicalSummary,
      sentimentAnalysis: analysis.sentimentAnalysis,
      sectorPerformance: analysis.sectorPerformance,
      author: analysis.author,
      aiModel: analysis.aiModel,
      dataSource: analysis.dataSource,
      language: analysis.language,
      status: analysis.status,
      featured: analysis.featured,
      viewCount: analysis.viewCount,
      publishedAt: analysis.publishedAt,
      createdAt: analysis.createdAt,
      updatedAt: analysis.updatedAt,
      // 为前端兼容性添加的字段
      created_at: analysis.createdAt,
      view_count: analysis.viewCount || 0,
      category: `${analysis.market}市場 - ${getMarketName(analysis.market)}`,
      slug: analysis.slug || analysis.id,
      source: analysis.author?.name || 'AI エキスパート'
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
    console.error('获取股票专家分析列表失败:', error);
    res.status(500).json({
      success: false,
      error: '获取数据失败',
      message: error.message
    });
  }
}

/**
 * 根据ID获取单个股票专家分析
 */
async function getStockExpertAnalysisById(req, res) {
  try {
    const { id } = req.params;

    // 尝试通过 slug 或 id 查找
    const analysis = await prisma.stockExpertAnalysis.findFirst({
      where: {
        OR: [
          { id: id },
          { slug: id }
        ]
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

    if (!analysis) {
      return res.status(404).json({
        success: false,
        error: '分析报告不存在'
      });
    }

    // 格式化数据
    const formattedAnalysis = {
      id: analysis.id,
      analysisType: analysis.analysisType,
      market: analysis.market,
      title: analysis.title,
      summary: analysis.summary,
      content: analysis.content,
      symbols: analysis.symbols,
      sectors: analysis.sectors,
      timeframe: analysis.timeframe,
      marketOutlook: analysis.marketOutlook,
      keyInsights: analysis.keyInsights,
      recommendations: analysis.recommendations,
      riskFactors: analysis.riskFactors,
      indexLevel: analysis.indexLevel,
      indexChange: analysis.indexChange,
      totalVolume: analysis.totalVolume,
      technicalSummary: analysis.technicalSummary,
      sentimentAnalysis: analysis.sentimentAnalysis,
      sectorPerformance: analysis.sectorPerformance,
      author: analysis.author,
      aiModel: analysis.aiModel,
      dataSource: analysis.dataSource,
      language: analysis.language,
      status: analysis.status,
      featured: analysis.featured,
      viewCount: analysis.viewCount,
      publishedAt: analysis.publishedAt,
      createdAt: analysis.createdAt,
      updatedAt: analysis.updatedAt,
      // 为前端兼容性添加的字段
      created_at: analysis.createdAt,
      view_count: analysis.viewCount || 0,
      category: `${analysis.market}市場 - ${getMarketName(analysis.market)}`,
      slug: analysis.slug || analysis.id,
      source: analysis.author?.name || 'AI エキスパート'
    };

    // 增加浏览次数
    await prisma.stockExpertAnalysis.update({
      where: { id: analysis.id },
      data: { viewCount: { increment: 1 } }
    });

    res.json({
      success: true,
      data: formattedAnalysis
    });

  } catch (error) {
    console.error('获取股票专家分析详情失败:', error);
    res.status(500).json({
      success: false,
      error: '获取数据失败',
      message: error.message
    });
  }
}

/**
 * 获取市场名称
 */
function getMarketName(market) {
  const marketNames = {
    'US': '米国株式市場',
    'JP': '日本株式市場', 
    'HK': '香港株式市場'
  };
  return marketNames[market] || market;
}

export {
  getStockExpertAnalysisList,
  getStockExpertAnalysisById
};
