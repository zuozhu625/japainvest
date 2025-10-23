/**
 * 分析报告存储服务
 * 负责将AI生成的分析报告保存到对应的数据库表中
 */

import { PrismaClient } from '@prisma/client';
import slugify from 'slugify';
import crypto from 'crypto';

const prisma = new PrismaClient();

class AnalysisStorageService {
  /**
   * 保存数字货币个股分析
   */
  async saveCryptoIndividualAnalysis(analysisData) {
    try {
      const slug = this.generateSlug(analysisData.title, analysisData.symbol);
      
      const data = {
        symbol: analysisData.symbol,
        symbolName: analysisData.symbolName,
        analysisType: 'individual',
        title: analysisData.title,
        content: analysisData.content,
        summary: analysisData.summary,
        slug,
        recommendation: analysisData.recommendation,
        priceTarget: analysisData.priceTarget,
        currentPrice: analysisData.currentPrice,
        targetDate: analysisData.targetDate,
        confidence: analysisData.confidence,
        riskLevel: analysisData.riskLevel,
        marketSentiment: analysisData.marketSentiment,
        marketCap: analysisData.marketCap,
        volume24h: analysisData.volume24h,
        priceChange24h: analysisData.priceChange24h,
        priceChange7d: analysisData.priceChange7d,
        priceChange30d: analysisData.priceChange30d,
        technicalIndicators: analysisData.technicalIndicators,
        fundamentalData: analysisData.fundamentalData,
        keyEvents: analysisData.keyEvents || [],
        aiModel: analysisData.aiModel || 'deepseek-chat',
        dataSource: analysisData.dataSource || [],
        authorId: analysisData.authorId,
        language: analysisData.language || 'ja',
        status: 'published',
        featured: analysisData.featured || false,
        publishedAt: new Date()
      };

      const result = await prisma.cryptoIndividualAnalysis.create({
        data,
        include: {
          author: true
        }
      });

      console.log(`✅ 数字货币个股分析已保存: ${result.id} - ${result.title}`);
      return result;
    } catch (error) {
      console.error('❌ 保存数字货币个股分析失败:', error);
      throw error;
    }
  }

  /**
   * 保存股票个股分析
   */
  async saveStockIndividualAnalysis(analysisData) {
    try {
      const slug = this.generateSlug(analysisData.title, analysisData.symbol);
      
      const data = {
        symbol: analysisData.symbol,
        symbolName: analysisData.symbolName,
        market: analysisData.market,
        exchange: analysisData.exchange,
        analysisType: 'individual',
        title: analysisData.title,
        content: analysisData.content,
        summary: analysisData.summary,
        slug,
        recommendation: analysisData.recommendation,
        priceTarget: analysisData.priceTarget,
        currentPrice: analysisData.currentPrice,
        targetDate: analysisData.targetDate,
        confidence: analysisData.confidence,
        riskLevel: analysisData.riskLevel,
        marketSentiment: analysisData.marketSentiment,
        marketCap: analysisData.marketCap,
        volume24h: analysisData.volume24h,
        priceChange24h: analysisData.priceChange24h,
        priceChange7d: analysisData.priceChange7d,
        priceChange30d: analysisData.priceChange30d,
        technicalIndicators: analysisData.technicalIndicators,
        fundamentalData: analysisData.fundamentalData,
        keyEvents: analysisData.keyEvents || [],
        sector: analysisData.sector,
        industry: analysisData.industry,
        aiModel: analysisData.aiModel || 'deepseek-chat',
        dataSource: analysisData.dataSource || [],
        authorId: analysisData.authorId,
        language: analysisData.language || 'ja',
        status: 'published',
        featured: analysisData.featured || false,
        publishedAt: new Date()
      };

      const result = await prisma.stockIndividualAnalysis.create({
        data,
        include: {
          author: true
        }
      });

      console.log(`✅ 股票个股分析已保存: ${result.id} - ${result.title}`);
      return result;
    } catch (error) {
      console.error('❌ 保存股票个股分析失败:', error);
      throw error;
    }
  }

  /**
   * 保存数字货币专家分析
   */
  async saveCryptoExpertAnalysis(analysisData) {
    try {
      const slug = this.generateSlug(analysisData.title);
      
      const data = {
        analysisType: analysisData.analysisType,
        title: analysisData.title,
        content: analysisData.content,
        summary: analysisData.summary,
        slug,
        symbols: analysisData.symbols || [],
        marketSegment: analysisData.marketSegment,
        timeframe: analysisData.timeframe,
        marketOutlook: analysisData.marketOutlook,
        keyInsights: analysisData.keyInsights || [],
        recommendations: analysisData.recommendations || [],
        riskFactors: analysisData.riskFactors || [],
        totalMarketCap: analysisData.totalMarketCap,
        totalVolume24h: analysisData.totalVolume24h,
        btcDominance: analysisData.btcDominance,
        technicalSummary: analysisData.technicalSummary,
        sentimentAnalysis: analysisData.sentimentAnalysis,
        aiModel: analysisData.aiModel || 'deepseek-chat',
        dataSource: analysisData.dataSource || [],
        authorId: analysisData.authorId,
        language: analysisData.language || 'ja',
        status: 'published',
        featured: analysisData.featured || false,
        publishedAt: new Date()
      };

      const result = await prisma.cryptoExpertAnalysis.create({
        data,
        include: {
          author: true
        }
      });

      console.log(`✅ 数字货币专家分析已保存: ${result.id} - ${result.title}`);
      return result;
    } catch (error) {
      console.error('❌ 保存数字货币专家分析失败:', error);
      throw error;
    }
  }

  /**
   * 保存股票专家分析
   */
  async saveStockExpertAnalysis(analysisData) {
    try {
      const slug = this.generateSlug(analysisData.title);
      
      const data = {
        analysisType: analysisData.analysisType,
        market: analysisData.market,
        title: analysisData.title,
        content: analysisData.content,
        summary: analysisData.summary,
        slug,
        symbols: analysisData.symbols || [],
        sectors: analysisData.sectors || [],
        timeframe: analysisData.timeframe,
        marketOutlook: analysisData.marketOutlook,
        keyInsights: analysisData.keyInsights || [],
        recommendations: analysisData.recommendations || [],
        riskFactors: analysisData.riskFactors || [],
        indexLevel: analysisData.indexLevel,
        indexChange: analysisData.indexChange,
        totalVolume: analysisData.totalVolume,
        technicalSummary: analysisData.technicalSummary,
        sentimentAnalysis: analysisData.sentimentAnalysis,
        sectorPerformance: analysisData.sectorPerformance,
        aiModel: analysisData.aiModel || 'deepseek-chat',
        dataSource: analysisData.dataSource || [],
        authorId: analysisData.authorId,
        language: analysisData.language || 'ja',
        status: 'published',
        featured: analysisData.featured || false,
        publishedAt: new Date()
      };

      const result = await prisma.stockExpertAnalysis.create({
        data,
        include: {
          author: true
        }
      });

      console.log(`✅ 股票专家分析已保存: ${result.id} - ${result.title}`);
      return result;
    } catch (error) {
      console.error('❌ 保存股票专家分析失败:', error);
      throw error;
    }
  }

  /**
   * 生成URL友好的slug
   */
  generateSlug(title, symbol = null) {
    const timestamp = Date.now();
    const randomStr = crypto.randomBytes(4).toString('hex');
    
    let baseSlug = slugify(title, {
      lower: true,
      strict: true,
      remove: /[*+~.()'"!:@]/g
    });

    // 截断过长的slug
    if (baseSlug.length > 50) {
      baseSlug = baseSlug.substring(0, 50);
    }

    if (symbol) {
      return `${symbol.toLowerCase()}-${baseSlug}-${randomStr}`;
    }
    
    return `${baseSlug}-${randomStr}`;
  }

  /**
   * 保存股票专家分析
   */
  async saveStockExpertAnalysis(data) {
    try {
      const analysis = await prisma.stockExpertAnalysis.create({
        data: {
          ...data,
          slug: this.generateSlug(data.title)
        }
      });
      
      console.log(`✅ 股票专家分析已保存: ${analysis.id} - ${analysis.title}`);
      return analysis;
    } catch (error) {
      console.error('保存股票专家分析失败:', error);
      throw error;
    }
  }

  /**
   * 保存数字货币专家分析
   */
  async saveCryptoExpertAnalysis(data) {
    try {
      const analysis = await prisma.cryptoExpertAnalysis.create({
        data: {
          ...data,
          slug: this.generateSlug(data.title)
        }
      });
      
      console.log(`✅ 数字货币专家分析已保存: ${analysis.id} - ${analysis.title}`);
      return analysis;
    } catch (error) {
      console.error('保存数字货币专家分析失败:', error);
      throw error;
    }
  }

  /**
   * 关闭数据库连接
   */
  async disconnect() {
    await prisma.$disconnect();
  }
}

export default AnalysisStorageService;

