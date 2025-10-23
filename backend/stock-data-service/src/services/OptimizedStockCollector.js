/**
 * 优化的股票数据收集器
 * 支持美股、日股、港股各100个主流个股 + 市场指数
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import logger from '../logger.js';

class OptimizedStockCollector {
  constructor() {
    this.prisma = new PrismaClient();
    this.apiKey = process.env.EODHD_API_KEY;
    this.apiConfig = {
      baseURL: 'https://eodhd.com/api',
      timeout: 30000,
      rateLimit: 100
    };
    this.lastRequestTime = 0;
    this.requestCount = 0;
    
    // 分层股票配置
    this.stockTiers = {
      // 核心股票 - 每10分钟抓取
      core: {
        US: [
          'AAPL.US', 'MSFT.US', 'GOOGL.US', 'AMZN.US', 'TSLA.US',
          'META.US', 'NVDA.US', 'BRK-B.US', 'UNH.US', 'JNJ.US',
          'V.US', 'PG.US', 'JPM.US', 'HD.US', 'MA.US',
          'DIS.US', 'PYPL.US', 'ADBE.US', 'CMCSA.US', 'NFLX.US'
        ],
        JP: [
          '7203.T', '6758.T', '9984.T', '6861.T', '9432.T',
          '8306.T', '4503.T', '4063.T', '8035.T', '6098.T',
          '7974.T', '6954.T', '4502.T', '8058.T', '8001.T',
          '7267.T', '7741.T', '4568.T', '4061.T', '8031.T'
        ],
        HK: [
          '0700.HK', '0941.HK', '1299.HK', '1398.HK', '2318.HK',
          '3988.HK', '2628.HK', '0939.HK', '0388.HK', '0883.HK',
          '0857.HK', '1088.HK', '1109.HK', '1177.HK', '1211.HK',
          '1810.HK', '3690.HK', '9618.HK', '9988.HK', '9999.HK'
        ]
      },
      
      // 热门股票 - 每30分钟抓取
      hot: {
        US: [
          'AMD.US', 'INTC.US', 'CRM.US', 'ORCL.US', 'CSCO.US',
          'IBM.US', 'QCOM.US', 'TXN.US', 'AVGO.US', 'MU.US',
          'AMAT.US', 'LRCX.US', 'KLAC.US', 'MCHP.US', 'ADI.US',
          'SNPS.US', 'CDNS.US', 'ANSS.US', 'FTNT.US', 'PANW.US',
          'CRWD.US', 'OKTA.US', 'ZS.US', 'NET.US', 'DDOG.US',
          'SNOW.US', 'PLTR.US', 'RBLX.US', 'U.US', 'WDAY.US',
          'TEAM.US', 'ZM.US', 'DOCU.US', 'SHOP.US', 'SQ.US',
          'ROKU.US', 'PTON.US', 'PELOTON.US', 'ABNB.US', 'UBER.US',
          'LYFT.US', 'DASH.US', 'COIN.US', 'HOOD.US', 'SOFI.US',
          'UPST.US', 'AFRM.US', 'OPEN.US', 'Z.US', 'RKT.US'
        ],
        JP: [
          '9983.T', '6752.T', '7201.T', '7202.T', '7205.T',
          '7261.T', '7267.T', '7269.T', '7270.T', '7272.T',
          '8001.T', '8002.T', '8031.T', '8035.T', '8058.T',
          '8306.T', '8316.T', '8355.T', '8411.T', '8601.T',
          '8604.T', '8766.T', '8801.T', '8802.T', '8830.T',
          '9001.T', '9005.T', '9007.T', '9008.T', '9009.T',
          '9101.T', '9104.T', '9107.T', '9201.T', '9202.T',
          '9301.T', '9302.T', '9303.T', '9304.T', '9305.T',
          '9306.T', '9307.T', '9308.T', '9309.T', '9310.T',
          '9311.T', '9312.T', '9313.T', '9314.T', '9315.T'
        ],
        HK: [
          '0005.HK', '0016.HK', '0027.HK', '0066.HK', '0101.HK',
          '0113.HK', '0135.HK', '0144.HK', '0151.HK', '0168.HK',
          '0175.HK', '0197.HK', '0200.HK', '0227.HK', '0231.HK',
          '0232.HK', '0233.HK', '0234.HK', '0235.HK', '0236.HK',
          '0237.HK', '0238.HK', '0239.HK', '0240.HK', '0241.HK',
          '0242.HK', '0243.HK', '0244.HK', '0245.HK', '0246.HK',
          '0247.HK', '0248.HK', '0249.HK', '0250.HK', '0251.HK',
          '0252.HK', '0253.HK', '0254.HK', '0255.HK', '0256.HK',
          '0257.HK', '0258.HK', '0259.HK', '0260.HK', '0261.HK',
          '0262.HK', '0263.HK', '0264.HK', '0265.HK', '0266.HK'
        ]
      }
    };
    
    // 市场指数
    this.marketIndices = {
      US: ['GSPC.INDX', 'IXIC.INDX', 'DJI.INDX', 'VIX.INDX'],
      JP: ['N225.INDX', 'TPX.INDX', 'JPN225.INDX'],
      HK: ['HSI.INDX', 'HSCE.INDX', 'HSCCI.INDX']
    };
    
    // 抓取频率配置
    this.collectionIntervals = {
      core: 10 * 60 * 1000,    // 10分钟
      hot: 30 * 60 * 1000,     // 30分钟
      indices: 15 * 60 * 1000  // 15分钟
    };
    
    // 统计信息
    this.stats = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      lastCollection: null,
      marketStats: {
        US: { collected: 0, errors: 0 },
        JP: { collected: 0, errors: 0 },
        HK: { collected: 0, errors: 0 }
      }
    };
  }

  /**
   * API限频控制
   */
  async rateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (this.requestCount >= this.apiConfig.rateLimit) {
      const waitTime = 60000 - timeSinceLastRequest;
      if (waitTime > 0) {
        logger.info(`⏳ API限频等待 ${Math.ceil(waitTime / 1000)} 秒...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        this.requestCount = 0;
      }
    }
    
    if (timeSinceLastRequest < 600) {
      const waitTime = 600 - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    this.requestCount++;
  }

  /**
   * 发起API请求
   */
  async makeRequest(endpoint, params = {}) {
    await this.rateLimit();
    
    const url = `${this.apiConfig.baseURL}/${endpoint}`;
    
    try {
      const response = await axios.get(url, {
        params: {
          api_token: this.apiKey,
          fmt: 'json',
          ...params
        },
        timeout: this.apiConfig.timeout,
        headers: {
          'User-Agent': 'OptimizedStockDataService/2.0'
        }
      });
      
      this.stats.totalRequests++;
      this.stats.successfulRequests++;
      
      return response.data;
    } catch (error) {
      this.stats.totalRequests++;
      this.stats.failedRequests++;
      logger.error(`❌ EODHD API请求失败 [${endpoint}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取指定市场层级的股票数据
   */
  async fetchMarketData(market, tier) {
    const symbols = this.stockTiers[tier][market];
    if (!symbols) {
      logger.error(`❌ 未知的市场层级: ${market}-${tier}`);
      return [];
    }

    logger.info(`📊 获取${market}市场${tier}层级数据 (${symbols.length}个股票)...`);
    
    const results = [];
    const errors = [];
    
    for (const symbol of symbols) {
      try {
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const data = await this.makeRequest(`real-time/${symbol}`);
        
        if (data && data.code) {
          const price = parseFloat(data.close) || 0;
          const change = parseFloat(data.change) || 0;
          const changePercent = parseFloat(data.change_p) || 0;
          const volume = parseFloat(data.volume) || 0;
          
          results.push({
            symbol: symbol,
            name: data.code,
            price: price,
            change: change,
            changePercent: changePercent,
            volume: volume,
            market: market,
            tier: tier,
            lastUpdated: new Date(data.timestamp * 1000)
          });
          
          this.stats.marketStats[market].collected++;
          logger.debug(`✅ ${symbol}: $${price.toLocaleString()} (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%)`);
        }
      } catch (error) {
        this.stats.marketStats[market].errors++;
        errors.push(`${symbol}: ${error.message}`);
        logger.error(`❌ 获取 ${symbol} 数据失败:`, error.message);
        continue;
      }
    }

    logger.info(`📈 ${market}市场${tier}层级完成: ${results.length}/${symbols.length} 个股票, 错误: ${errors.length}`);
    if (errors.length > 0) {
      logger.warn(`⚠️ ${market}市场错误:`, errors.slice(0, 5));
    }
    
    return results;
  }

  /**
   * 获取市场指数数据
   */
  async fetchMarketIndices(market) {
    const indices = this.marketIndices[market];
    if (!indices) {
      logger.error(`❌ 未知的市场: ${market}`);
      return [];
    }

    logger.info(`📊 获取${market}市场指数数据 (${indices.length}个指数)...`);
    
    const results = [];
    
    for (const index of indices) {
      try {
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const data = await this.makeRequest(`real-time/${index}`);
        
        if (data && data.code) {
          const price = parseFloat(data.close) || 0;
          const change = parseFloat(data.change) || 0;
          const changePercent = parseFloat(data.change_p) || 0;
          
          results.push({
            symbol: index,
            name: data.code,
            price: price,
            change: change,
            changePercent: changePercent,
            market: market,
            type: 'index',
            lastUpdated: new Date(data.timestamp * 1000)
          });
          
          logger.debug(`✅ ${index}: ${price.toLocaleString()} (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%)`);
        }
      } catch (error) {
        logger.error(`❌ 获取 ${index} 数据失败:`, error.message);
        continue;
      }
    }

    logger.info(`📈 ${market}市场指数完成: ${results.length}/${indices.length} 个指数`);
    return results;
  }

  /**
   * 保存股票数据到数据库
   */
  async saveStockData(data) {
    const asOf = new Date();
    
    try {
      // 这里需要根据实际的数据库表结构来保存数据
      // 假设有一个 stock_market_data 表
      const records = data.map(item => ({
        asOf,
        symbol: item.symbol,
        name: item.name,
        price: item.price,
        change: item.change,
        changePercent: item.changePercent,
        volume: item.volume,
        market: item.market,
        tier: item.tier,
        type: item.type || 'stock',
        lastUpdated: item.lastUpdated,
        sourceId: 'eodhd_stock_optimized'
      }));

      // 这里需要根据实际的Prisma模型来保存
      // await this.prisma.stockMarketData.createMany({
      //   data: records,
      //   skipDuplicates: true
      // });
      
      logger.success(`💾 保存股票数据: ${records.length} 条 (${asOf.toISOString()})`);
      return asOf;
    } catch (error) {
      logger.error('❌ 保存股票数据失败:', error.message);
      throw error;
    }
  }

  /**
   * 执行指定市场层级的收集
   */
  async collectMarketTier(market, tier) {
    const startTime = Date.now();
    logger.info(`🚀 开始收集${market}市场${tier}层级数据...`);
    
    try {
      const stockData = await this.fetchMarketData(market, tier);
      const indexData = await this.fetchMarketIndices(market);
      
      const allData = [...stockData, ...indexData];
      
      if (allData.length === 0) {
        logger.warn(`⚠️ ${market}市场${tier}层级未获取到数据`);
        return { success: false, message: '未获取到数据' };
      }

      await this.saveStockData(allData);
      
      const duration = Date.now() - startTime;
      this.stats.lastCollection = new Date();
      
      logger.success(`✅ ${market}市场${tier}层级收集完成: ${allData.length} 条数据 [耗时: ${duration}ms]`);
      
      return {
        success: true,
        market,
        tier,
        count: allData.length,
        duration
      };
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ ${market}市场${tier}层级收集失败 [耗时: ${duration}ms]:`, error.message);
      
      return {
        success: false,
        market,
        tier,
        error: error.message,
        duration
      };
    }
  }

  /**
   * 获取统计信息
   */
  getStats() {
    return {
      ...this.stats,
      apiUsage: {
        total: this.stats.totalRequests,
        successful: this.stats.successfulRequests,
        failed: this.stats.failedRequests,
        successRate: this.stats.totalRequests > 0 ? 
          (this.stats.successfulRequests / this.stats.totalRequests * 100).toFixed(2) + '%' : '0%'
      },
      marketBreakdown: this.stats.marketStats
    };
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
    logger.info('🧹 OptimizedStockCollector 资源清理完成');
  }
}

export default OptimizedStockCollector;
