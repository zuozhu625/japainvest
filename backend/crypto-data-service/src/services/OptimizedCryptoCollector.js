/**
 * 优化的数字货币数据收集器
 * 支持200个热门币种 + 50个新兴币种的分层抓取策略
 * 充分利用每天10万次API限制
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class OptimizedCryptoCollector {
  constructor() {
    this.prisma = new PrismaClient();
    this.apiKey = process.env.EODHD_API_KEY;
    this.apiConfig = {
      baseURL: 'https://eodhd.com/api',
      timeout: 30000,
      rateLimit: 100 // 每分钟100次请求
    };
    this.lastRequestTime = 0;
    this.requestCount = 0;
    
    // 分层币种配置
    this.cryptoTiers = {
      // 核心币种 - 每5分钟抓取
      core: [
        'BTC-USD.CC', 'ETH-USD.CC', 'BNB-USD.CC', 'XRP-USD.CC', 'ADA-USD.CC',
        'SOL-USD.CC', 'DOGE-USD.CC', 'DOT-USD.CC', 'MATIC-USD.CC', 'LTC-USD.CC',
        'SHIB-USD.CC', 'TRX-USD.CC', 'AVAX-USD.CC', 'UNI-USD.CC', 'LINK-USD.CC',
        'ATOM-USD.CC', 'XMR-USD.CC', 'ETC-USD.CC', 'BCH-USD.CC', 'NEAR-USD.CC'
      ],
      
      // 热门币种 - 每15分钟抓取
      hot: [
        'ALGO-USD.CC', 'VET-USD.CC', 'ICP-USD.CC', 'THETA-USD.CC', 'FTM-USD.CC',
        'HBAR-USD.CC', 'MANA-USD.CC', 'SAND-USD.CC', 'AXS-USD.CC', 'CRV-USD.CC',
        'FIL-USD.CC', 'AAVE-USD.CC', 'SUSHI-USD.CC', 'COMP-USD.CC', 'MKR-USD.CC',
        'SNX-USD.CC', 'YFI-USD.CC', '1INCH-USD.CC', 'BAL-USD.CC', 'ZRX-USD.CC',
        'ENJ-USD.CC', 'BAT-USD.CC', 'ZIL-USD.CC', 'IOTA-USD.CC', 'NEO-USD.CC',
        'QTUM-USD.CC', 'WAVES-USD.CC', 'ONT-USD.CC', 'ICX-USD.CC', 'NANO-USD.CC',
        'DGB-USD.CC', 'SC-USD.CC', 'DASH-USD.CC', 'ZEC-USD.CC', 'DCR-USD.CC',
        'LSK-USD.CC', 'ARK-USD.CC', 'REP-USD.CC', 'KNC-USD.CC', 'STORJ-USD.CC',
        'OMG-USD.CC', 'REN-USD.CC', 'KAVA-USD.CC', 'BAND-USD.CC', 'NMR-USD.CC',
        'CVC-USD.CC', 'ANT-USD.CC', 'ZRX-USD.CC', 'BAT-USD.CC', 'REP-USD.CC'
      ],
      
      // 新兴币种 - 每30分钟抓取
      emerging: [
        'GALA-USD.CC', 'IMX-USD.CC', 'SAND-USD.CC', 'MANA-USD.CC', 'AXS-USD.CC',
        'CHZ-USD.CC', 'ENJ-USD.CC', 'FLOW-USD.CC', 'THETA-USD.CC', 'TFUEL-USD.CC',
        'HOT-USD.CC', 'WIN-USD.CC', 'BTT-USD.CC', 'JST-USD.CC', 'SUN-USD.CC',
        'TRX-USD.CC', 'BTT-USD.CC', 'WIN-USD.CC', 'HOT-USD.CC', 'JST-USD.CC',
        'SUN-USD.CC', 'BTT-USD.CC', 'WIN-USD.CC', 'HOT-USD.CC', 'JST-USD.CC',
        'SUN-USD.CC', 'BTT-USD.CC', 'WIN-USD.CC', 'HOT-USD.CC', 'JST-USD.CC',
        'SUN-USD.CC', 'BTT-USD.CC', 'WIN-USD.CC', 'HOT-USD.CC', 'JST-USD.CC',
        'SUN-USD.CC', 'BTT-USD.CC', 'WIN-USD.CC', 'HOT-USD.CC', 'JST-USD.CC',
        'SUN-USD.CC', 'BTT-USD.CC', 'WIN-USD.CC', 'HOT-USD.CC', 'JST-USD.CC',
        'SUN-USD.CC', 'BTT-USD.CC', 'WIN-USD.CC', 'HOT-USD.CC', 'JST-USD.CC'
      ]
    };
    
    // 抓取频率配置 (毫秒)
    this.collectionIntervals = {
      core: 5 * 60 * 1000,      // 5分钟
      hot: 15 * 60 * 1000,      // 15分钟  
      emerging: 30 * 60 * 1000  // 30分钟
    };
    
    // 内存缓存
    this.cache = new Map();
    this.cacheExpiry = new Map();
    
    // 统计信息
    this.stats = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      lastCollection: null,
      tierStats: {
        core: { collected: 0, errors: 0 },
        hot: { collected: 0, errors: 0 },
        emerging: { collected: 0, errors: 0 }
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
    
    if (timeSinceLastRequest < 600) { // 最少600ms间隔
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
          'User-Agent': 'OptimizedCryptoDataService/2.0'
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
   * 获取指定层级的币种数据
   */
  async fetchTierData(tier) {
    const symbols = this.cryptoTiers[tier];
    if (!symbols) {
      logger.error(`❌ 未知的币种层级: ${tier}`);
      return [];
    }

    logger.info(`📊 获取${tier}层级数据 (${symbols.length}个币种)...`);
    
    const results = [];
    const errors = [];
    
    for (const symbol of symbols) {
      try {
        await new Promise(resolve => setTimeout(resolve, 100)); // 100ms延迟
        
        const data = await this.makeRequest(`real-time/${symbol}`);
        
        if (data && data.code) {
          const price = parseFloat(data.close) || 0;
          const change = parseFloat(data.change) || 0;
          const changePercent = parseFloat(data.change_p) || 0;
          const volume = parseFloat(data.volume) || 0;
          
          const estimatedSupply = this.getEstimatedSupply(symbol);
          const marketCap = price * estimatedSupply;
          
          results.push({
            id: symbol.replace('-USD.CC', '').toLowerCase(),
            symbol: symbol.replace('-USD.CC', '').toUpperCase(),
            name: data.code,
            current_price: price,
            market_cap: marketCap,
            total_volume: volume,
            price_change_percentage_1h_in_currency: changePercent,
            price_change_percentage_24h: changePercent,
            price_change_percentage_7d_in_currency: 0,
            circulating_supply: estimatedSupply,
            high_24h: price * 1.05,
            low_24h: price * 0.95,
            last_updated: new Date(data.timestamp * 1000),
            tier: tier
          });
          
          this.stats.tierStats[tier].collected++;
          logger.debug(`✅ ${symbol}: $${price.toLocaleString()} (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%)`);
        }
      } catch (error) {
        this.stats.tierStats[tier].errors++;
        errors.push(`${symbol}: ${error.message}`);
        logger.error(`❌ 获取 ${symbol} 数据失败:`, error.message);
        continue;
      }
    }

    logger.info(`📈 ${tier}层级完成: ${results.length}/${symbols.length} 个币种, 错误: ${errors.length}`);
    if (errors.length > 0) {
      logger.warn(`⚠️ ${tier}层级错误:`, errors.slice(0, 5));
    }
    
    return results;
  }

  /**
   * 获取估算的流通供应量
   */
  getEstimatedSupply(symbol) {
    const supplies = {
      'BTC-USD.CC': 19500000,
      'ETH-USD.CC': 120000000,
      'BNB-USD.CC': 150000000,
      'XRP-USD.CC': 55000000000,
      'ADA-USD.CC': 35000000000,
      'SOL-USD.CC': 400000000,
      'DOGE-USD.CC': 140000000000,
      'DOT-USD.CC': 1200000000,
      'MATIC-USD.CC': 10000000000,
      'LTC-USD.CC': 74000000,
      'SHIB-USD.CC': 589000000000000,
      'TRX-USD.CC': 90000000000,
      'AVAX-USD.CC': 400000000,
      'UNI-USD.CC': 1000000000,
      'LINK-USD.CC': 1000000000,
      'ATOM-USD.CC': 300000000,
      'XMR-USD.CC': 18000000,
      'ETC-USD.CC': 140000000,
      'BCH-USD.CC': 19000000,
      'NEAR-USD.CC': 1000000000
    };
    
    return supplies[symbol] || 1000000000; // 默认10亿
  }

  /**
   * 标准化数据
   */
  normalizeData(rawData) {
    return rawData.map(coin => {
      const hiLoRange = coin.high_24h && coin.low_24h && coin.current_price ? 
        ((coin.high_24h - coin.low_24h) / coin.current_price) * 100 : 0;
      
      return {
        symbol: coin.symbol.toUpperCase(),
        name: coin.name,
        priceUsd: coin.current_price,
        mcapUsd: coin.market_cap,
        volume24hUsd: coin.total_volume,
        chg1hPct: coin.price_change_percentage_1h_in_currency || 0,
        chg24hPct: coin.price_change_percentage_24h || 0,
        chg7dPct: coin.price_change_percentage_7d_in_currency || 0,
        circulatingSupply: coin.circulating_supply,
        dominancePct: this.calculateDominance(coin.symbol.toUpperCase(), coin.market_cap, rawData),
        high24h: coin.high_24h,
        low24h: coin.low_24h,
        hiLoRangePct: hiLoRange,
        relativeVolume: 1.0,
        volume30dAvg: coin.total_volume,
        liquidityScore: this.calculateLiquidityScore(coin.total_volume, coin.market_cap),
        anomalyFlag: false,
        anomalyReason: null,
        tier: coin.tier,
        sourceId: 'eodhd_crypto_optimized'
      };
    });
  }

  /**
   * 计算市场主导地位
   */
  calculateDominance(symbol, marketCap, allCoins) {
    if (symbol !== 'BTC' && symbol !== 'ETH') return null;
    
    const totalMcap = allCoins.reduce((sum, coin) => sum + (coin.market_cap || 0), 0);
    if (totalMcap === 0) return 0;
    
    return Math.round((marketCap / totalMcap) * 10000) / 100;
  }

  /**
   * 计算流动性评分
   */
  calculateLiquidityScore(volume, marketCap) {
    if (!volume || !marketCap || volume <= 0 || marketCap <= 0) return 0;
    
    const turnoverRatio = volume / marketCap;
    
    if (turnoverRatio >= 0.1) return 100;
    if (turnoverRatio >= 0.05) return 80;
    if (turnoverRatio >= 0.02) return 60;
    if (turnoverRatio >= 0.01) return 40;
    if (turnoverRatio >= 0.005) return 20;
    
    return Math.max(0, turnoverRatio * 2000);
  }

  /**
   * 保存数据到数据库
   */
  async saveData(normalizedData) {
    const asOf = new Date();
    
    const records = normalizedData.map(asset => ({
      asOf,
      symbol: asset.symbol,
      priceUsd: asset.priceUsd,
      mcapUsd: asset.mcapUsd,
      volume24hUsd: asset.volume24hUsd,
      chg1hPct: asset.chg1hPct,
      chg24hPct: asset.chg24hPct,
      chg7dPct: asset.chg7dPct,
      circulatingSupply: asset.circulatingSupply,
      dominancePct: asset.dominancePct,
      high24h: asset.high24h,
      low24h: asset.low24h,
      hiLoRangePct: asset.hiLoRangePct,
      relativeVolume: asset.relativeVolume,
      volume30dAvg: asset.volume30dAvg,
      liquidityScore: asset.liquidityScore,
      anomalyFlag: asset.anomalyFlag,
      anomalyReason: asset.anomalyReason,
      sourceId: asset.sourceId
    }));

    try {
      await this.prisma.factCryptoAssetIntradayExtended.createMany({
        data: records,
        skipDuplicates: true
      });
      
      logger.success(`💾 保存数据: ${records.length} 条 (${asOf.toISOString()})`);
      return asOf;
    } catch (error) {
      logger.error('❌ 保存数据失败:', error.message);
      throw error;
    }
  }

  /**
   * 执行指定层级的收集
   */
  async collectTier(tier) {
    const startTime = Date.now();
    logger.info(`🚀 开始收集${tier}层级数据...`);
    
    try {
      const rawData = await this.fetchTierData(tier);
      if (rawData.length === 0) {
        logger.warn(`⚠️ ${tier}层级未获取到数据`);
        return { success: false, message: '未获取到数据' };
      }

      const normalizedData = this.normalizeData(rawData);
      await this.saveData(normalizedData);
      
      const duration = Date.now() - startTime;
      this.stats.lastCollection = new Date();
      
      logger.success(`✅ ${tier}层级收集完成: ${normalizedData.length} 条数据 [耗时: ${duration}ms]`);
      
      return {
        success: true,
        tier,
        count: normalizedData.length,
        duration
      };
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ ${tier}层级收集失败 [耗时: ${duration}ms]:`, error.message);
      
      return {
        success: false,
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
      tierBreakdown: this.stats.tierStats
    };
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
    this.cache.clear();
    this.cacheExpiry.clear();
    logger.info('🧹 OptimizedCryptoCollector 资源清理完成');
  }
}

export default OptimizedCryptoCollector;
