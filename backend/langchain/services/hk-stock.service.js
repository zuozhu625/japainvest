/**
 * 香港股市综合服务
 * 整合数据库访问和分析功能的统一服务
 * 提供对PostgreSQL和Redis的香港股市数据访问功能以及完整的分析逻辑
 * 专门为香港股市每日行情分析智能体设计
 */

import Redis from 'redis';

class HKStockService {
  constructor(config) {
    // 数据库连接
    this.prisma = null;
    this.redis = null;
    this.isConnected = false;
    
    // 分析配置
    this.config = config || {
      coreSymbols: ["0700.HK", "9988.HK", "3690.HK", "1810.HK", "1211.HK", "2382.HK", "1024.HK"], // 腾讯、阿里、美团、小米、比亚迪、舜宇光学、快手
      focusSectors: 10,
      topNGainers: 10,
      topNLosers: 10,
      minMcapHkd: 10000000000, // 100亿港元
      minTurnoverHkd: 100000000, // 1亿港元
      outputLanguage: 'ja',
      dateFormat: 'YYYY年M月D日（ddd）HKT',
      fundFlowLabel: '资金流口径＝南向/北向资金净流数据，无则使用成交量偏离度代理'
    };
  }

  // ==================== 数据库连接管理 ====================

  /**
   * 初始化数据库连接
   */
  async initialize() {
    return this.initializeConnections();
  }

  /**
   * 初始化数据库连接
   */
  async initializeConnections() {
    try {
      // 初始化 Prisma 客户端 - 连接到 stock-data-service 数据库
      const { PrismaClient: StockDataPrismaClient } = await import('../../stock-data-service/node_modules/@prisma/client/index.js');
      
      this.prisma = new StockDataPrismaClient({
        log: ['error', 'warn'],
        errorFormat: 'pretty',
      });

      // 测试数据库连接
      await this.prisma.$connect();
      console.log('✅ 香港股市数据库连接成功 (stock-data-service)');

      // 初始化 Redis 客户端
      this.redis = Redis.createClient({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        db: process.env.REDIS_DB || 0,
      });

      this.redis.on('error', (err) => {
        console.error('❌ Redis 连接错误:', err);
      });

      this.redis.on('connect', () => {
        console.log('✅ Redis 连接成功');
      });

      await this.redis.connect();
      this.isConnected = true;

      return true;
    } catch (error) {
      console.error('❌ 数据库连接失败:', error);
      this.isConnected = false;
      throw error;
    }
  }

  /**
   * 检查连接状态
   */
  async checkConnection() {
    try {
      if (!this.prisma) {
        return { status: 'disconnected', message: 'Prisma client not initialized' };
      }

      // 测试数据库连接
      await this.prisma.$queryRaw`SELECT 1`;
      
      // 测试Redis连接
      await this.redis.ping();

      return { 
        status: 'connected', 
        message: 'All connections healthy',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return { 
        status: 'error', 
        message: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 关闭连接
   */
  async disconnect() {
    try {
      if (this.prisma) {
        await this.prisma.$disconnect();
      }
      if (this.redis) {
        await this.redis.quit();
      }
      this.isConnected = false;
      console.log('✅ 香港股市数据库连接已关闭');
    } catch (error) {
      console.error('❌ 关闭连接时出错:', error);
    }
  }

  // ==================== 数据查询方法 ====================

  /**
   * 获取香港指数日度数据（从市场概览表）
   */
  async getHkIndexDaily(date = null) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      // 从市场概览表获取指数数据
      const data = await this.prisma.factHkMarketOverview.findMany({
        where: {
          asOf: {
            gte: new Date(targetDate + 'T00:00:00.000Z'),
            lt: new Date(targetDate + 'T23:59:59.999Z')
          },
          indexCode: {
            in: ['HSI', 'HSCEI', 'HSTECH'] // 恒生指数、国企指数、科技指数
          }
        },
        include: {
          index: true
        }
      });
      
      // 转换为用户期望的格式
      const result = {
        date: targetDate,
        hsi: null,
        hscei: null,
        hstech: null,
        total_turnover_hkd: null,
        advancers: null,
        decliners: null,
        new_high_52w: null,
        new_low_52w: null
      };
      
      data.forEach(item => {
        if (item.indexCode === 'HSI') {
          result.hsi = item.indexValue;
          result.total_turnover_hkd = item.totalTurnoverHkd;
          result.advancers = item.advancers;
          result.decliners = item.decliners;
          result.new_high_52w = item.newHigh52w;
          result.new_low_52w = item.newLow52w;
        } else if (item.indexCode === 'HSCEI') {
          result.hscei = item.indexValue;
        } else if (item.indexCode === 'HSTECH') {
          result.hstech = item.indexValue;
        }
      });
      
      return result;
    } catch (error) {
      console.error('获取香港指数日度数据失败:', error);
      return null;
    }
  }

  /**
   * 获取香港板块日度数据（从市场概览表）
   */
  async getHkSectorDaily(date = null, limit = 10) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      const data = await this.prisma.factHkMarketOverview.findMany({
        where: {
          asOf: {
            gte: new Date(targetDate + 'T00:00:00.000Z'),
            lt: new Date(targetDate + 'T23:59:59.999Z')
          },
          sectorId: {
            not: null
          }
        },
        include: {
          sector: true
        },
        orderBy: [
          { sectorRetCapw: 'desc' },
          { sectorTurnoverHkd: 'desc' }
        ],
        take: limit
      });
      
      // 转换为用户期望的格式
      return data.map(item => ({
        date: targetDate,
        sector_id: item.sectorId,
        sector_name: item.sector?.sectorName || item.sectorId,
        ret_1d_capw: item.sectorRetCapw,
        ret_1d_eqw: item.sectorRetEqw,
        turnover_hkd: item.sectorTurnoverHkd,
        flow_proxy_pct: item.sectorFlowProxy,
        sample_size: item.sectorSampleSize
      }));
    } catch (error) {
      console.error('获取香港板块日度数据失败:', error);
      return [];
    }
  }

  /**
   * 获取香港个股日度数据
   */
  async getHkSymbolDaily(date = null, limit = 20) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      const data = await this.prisma.factHkStockDaily.findMany({
        where: {
          asOf: {
            gte: new Date(targetDate + 'T00:00:00.000Z'),
            lt: new Date(targetDate + 'T23:59:59.999Z')
          }
        },
        include: {
          stock: true
        },
        orderBy: [
          { ret1dPct: 'desc' }
        ],
        take: limit
      });
      
      // 转换为用户期望的格式
      return data.map(item => ({
        date: targetDate,
        ticker: item.symbol,
        name: item.stock?.name || item.symbol,
        sector_id: item.stock?.sectorId,
        close_hkd: item.closeHkd,
        ret_1d_pct: item.ret1dPct,
        turnover_hkd: item.turnoverHkd,
        mcap_hkd: item.mcapHkd,
        rv20: item.rv20
      }));
    } catch (error) {
      console.error('获取香港个股日度数据失败:', error);
      return [];
    }
  }

  /**
   * 获取涨跌幅榜单
   */
  async getTopGainersLosers(date = null) {
    try {
      const targetDate = date || new Date();
      
      const result = await this.prisma.factHkStockDaily.findMany({
        where: {
          asOf: {
            gte: new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()),
            lt: new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() + 1)
          },
          mcapHkd: {
            gte: this.config.minMcapHkd
          },
          turnoverHkd: {
            gte: this.config.minTurnoverHkd
          },
          ret1dPct: {
            not: null
          }
        },
        include: {
          stock: true
        },
        orderBy: {
          ret1dPct: 'desc'
        }
      });

      if (!result || result.length === 0) {
        console.log('⚠️ 未找到香港股票涨跌幅数据');
        return { gainers: [], losers: [] };
      }

      const gainers = result.slice(0, this.config.topNGainers).map(item => ({
        ticker: item.symbol,
        name: item.stock?.name || item.symbol,
        sectorName: item.stock?.sectorName,
        closeHkd: item.closeHkd,
        ret1dPct: item.ret1dPct,
        turnoverHkd: item.turnoverHkd,
        mcapHkd: item.mcapHkd
      }));

      const losers = result.slice(-this.config.topNLosers).reverse().map(item => ({
        ticker: item.symbol,
        name: item.stock?.name || item.symbol,
        sectorName: item.stock?.sectorName,
        closeHkd: item.closeHkd,
        ret1dPct: item.ret1dPct,
        turnoverHkd: item.turnoverHkd,
        mcapHkd: item.mcapHkd
      }));

      return { gainers, losers };
    } catch (error) {
      console.error('❌ 获取香港股票涨跌幅榜单失败:', error);
      throw error;
    }
  }

  /**
   * 获取南北向资金流数据（从市场概览表）
   */
  async getSouthNorthFlow(date = null) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      // 注意：根据schema，港股市场概览表没有southboundFlow字段
      // 这里返回模拟数据或从其他数据源获取
      const data = await this.prisma.factHkMarketOverview.findFirst({
        where: {
          asOf: {
            gte: new Date(targetDate + 'T00:00:00.000Z'),
            lt: new Date(targetDate + 'T23:59:59.999Z')
          }
        },
        orderBy: {
          asOf: 'desc'
        }
      });
      
      // 转换为用户期望的格式
      return data ? {
        date: targetDate,
        southbound_net_hkd: null, // 暂时返回null，需要从其他数据源获取
        northbound_net_cny: null // 暂时返回null，需要从其他数据源获取
      } : null;
    } catch (error) {
      console.error('获取南北向资金流数据失败:', error);
      return null;
    }
  }

  /**
   * 获取核心股票数据
   */
  async getCoreStocksData(date = null) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      const data = await this.prisma.factHkStockDaily.findMany({
        where: {
          asOf: {
            gte: new Date(targetDate + 'T00:00:00.000Z'),
            lt: new Date(targetDate + 'T23:59:59.999Z')
          },
          symbol: {
            in: this.config.coreSymbols
          }
        },
        include: {
          stock: true
        }
      });
      
      // 转换为用户期望的格式
      return data.map(item => ({
        date: targetDate,
        ticker: item.symbol,
        name: item.stock?.name || item.symbol,
        sector_id: item.stock?.sectorId,
        close_hkd: item.closeHkd,
        ret_1d_pct: item.ret1dPct,
        turnover_hkd: item.turnoverHkd,
        mcap_hkd: item.mcapHkd,
        rv20: item.rv20
      }));
    } catch (error) {
      console.error('获取核心股票数据失败:', error);
      return [];
    }
  }

  /**
   * 获取技术指标数据
   */
  async getTechnicalIndicators(date = null) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      const data = await this.prisma.factHkStockTechnical.findMany({
        where: {
          asOf: {
            gte: new Date(targetDate + 'T00:00:00.000Z'),
            lt: new Date(targetDate + 'T23:59:59.999Z')
          },
          interval: '1d' // 日度数据
        },
        include: {
          stock: true
        }
      });
      
      return data;
    } catch (error) {
      console.error('获取技术指标数据失败:', error);
      return [];
    }
  }

  /**
   * 获取核心股票数据
   */
  async getCoreStocks(date = null) {
    try {
      const targetDate = date || new Date();
      
      const result = await this.prisma.factHkStockDaily.findMany({
        where: {
          asOf: {
            gte: new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()),
            lt: new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() + 1)
          },
          symbol: {
            in: this.config.coreSymbols
          }
        },
        include: {
          stock: true
        }
      });

      if (!result || result.length === 0) {
        console.log('⚠️ 未找到核心股票数据');
        return [];
      }

      return result.map(item => ({
        ticker: item.symbol,
        name: item.stock?.name || item.symbol,
        sectorName: item.stock?.sectorName,
        closeHkd: item.closeHkd,
        ret1dPct: item.ret1dPct,
        turnoverHkd: item.turnoverHkd,
        mcapHkd: item.mcapHkd,
        rv20: item.rv20,
        hi52w: item.hi52w,
        lo52w: item.lo52w
      }));
    } catch (error) {
      console.error('❌ 获取核心股票数据失败:', error);
      throw error;
    }
  }

  // ==================== Redis 缓存方法 ====================

  /**
   * 从Redis获取榜单数据
   */
  async getRedisRankings(key) {
    try {
      const data = await this.redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error(`❌ 从Redis获取数据失败 (${key}):`, error);
      return null;
    }
  }

  /**
   * 从Redis获取市场数据
   */
  async getRedisMarketData(key) {
    try {
      const data = await this.redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error(`❌ 从Redis获取市场数据失败 (${key}):`, error);
      return null;
    }
  }

  /**
   * 向Redis设置榜单数据
   */
  async setRedisRankings(key, data, expireSeconds = 3600) {
    try {
      await this.redis.setEx(key, expireSeconds, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error(`❌ 向Redis设置数据失败 (${key}):`, error);
      return false;
    }
  }

  // ==================== 分析逻辑方法 ====================

  /**
   * 生成香港股市每日分析报告
   */
  async generateDailyAnalysis(date = null) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      // 获取所有必要数据
      const [
        indexData,
        sectorData,
        symbolData,
        southNorthFlow,
        coreStocks,
        technicalData
      ] = await Promise.all([
        this.getHkIndexDaily(targetDate),
        this.getHkSectorDaily(targetDate, 10),
        this.getHkSymbolDaily(targetDate, 20),
        this.getSouthNorthFlow(targetDate),
        this.getCoreStocksData(targetDate),
        this.getTechnicalIndicators(targetDate)
      ]);

      // 从Redis获取补充数据
      const redisData = await this.getRedisMarketData(`hk_market_${targetDate}`);

      // 构建分析数据
      const analysisData = {
        date: targetDate,
        market: {
          indices: indexData,
          breadth: indexData ? {
            advancers: indexData.advancers,
            decliners: indexData.decliners,
            new_high_52w: indexData.new_high_52w,
            new_low_52w: indexData.new_low_52w,
            total_turnover: indexData.total_turnover_hkd
          } : null
        },
        sectors: sectorData,
        stocks: {
          all: symbolData,
          core: coreStocks
        },
        flows: {
          southNorth: southNorthFlow
        },
        technical: technicalData,
        redis: redisData
      };

      return analysisData;
    } catch (error) {
      console.error('生成香港股市每日分析失败:', error);
      throw error;
    }
  }

  /**
   * 生成摘要
   */
  generateSummary(indexData, sectorData, fundFlow) {
    const hsi = indexData.find(item => item.indexCode === 'HSI');
    const hscei = indexData.find(item => item.indexCode === 'HSCEI');
    const hstech = indexData.find(item => item.indexCode === 'HSTECH');
    
    const topSector = sectorData[0];
    
    return `恒生指数${hsi ? (hsi.indexChgPct > 0 ? '上涨' : '下跌') + Math.abs(hsi.indexChgPct).toFixed(2) + '%' : '数据缺失'}，` +
           `国企指数${hscei ? (hscei.indexChgPct > 0 ? '上涨' : '下跌') + Math.abs(hscei.indexChgPct).toFixed(2) + '%' : '数据缺失'}，` +
           `科技指数${hstech ? (hstech.indexChgPct > 0 ? '上涨' : '下跌') + Math.abs(hstech.indexChgPct).toFixed(2) + '%' : '数据缺失'}。` +
           `${topSector ? topSector.sectorName + '板块表现最佳' : '板块数据缺失'}。`;
  }

  /**
   * 生成详细内容
   */
  generateDetailedContent(indexData, sectorData, symbolData, topGainersLosers, coreStocks, fundFlow) {
    return {
      market: {
        indices: indexData,
        breadth: {
          advancers: indexData.reduce((sum, item) => sum + (item.advancers || 0), 0),
          decliners: indexData.reduce((sum, item) => sum + (item.decliners || 0), 0),
          newHigh52w: indexData.reduce((sum, item) => sum + (item.newHigh52w || 0), 0),
          newLow52w: indexData.reduce((sum, item) => sum + (item.newLow52w || 0), 0)
        },
        turnover: indexData.reduce((sum, item) => sum + (item.totalTurnoverHkd || 0), 0)
      },
      sectors: sectorData,
      coreStocks: coreStocks,
      rankings: topGainersLosers,
      fundFlow: fundFlow,
      risks: this.generateRiskAssessment(indexData, sectorData, fundFlow)
    };
  }

  /**
   * 生成风险评估
   */
  generateRiskAssessment(indexData, sectorData, fundFlow) {
    const risks = [];
    
    // 市场波动风险
    const avgVolatility = indexData.reduce((sum, item) => sum + Math.abs(item.indexChgPct || 0), 0) / indexData.length;
    if (avgVolatility > 2) {
      risks.push('市场波动较大，注意风险控制');
    }
    
    // 流动性风险
    const totalTurnover = indexData.reduce((sum, item) => sum + (item.totalTurnoverHkd || 0), 0);
    if (totalTurnover < 100000000000) { // 1000亿港元
      risks.push('市场成交量偏低，流动性风险上升');
    }
    
    // 政策风险
    risks.push('关注中美关系、香港政策变化对市场的影响');
    
    // 汇率风险
    risks.push('注意港元汇率波动对投资收益的影响');
    
    return risks;
  }
}

export default HKStockService;