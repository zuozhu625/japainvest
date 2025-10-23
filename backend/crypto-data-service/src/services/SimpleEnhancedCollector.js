/**
 * 简化版增强数字货币收集器
 * 不依赖外部包，使用原生功能
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class SimpleEnhancedCollector {
  constructor() {
    this.prisma = new PrismaClient();
    this.apiKey = process.env.EODHD_API_KEY;
    this.apiConfig = {
      baseURL: 'https://eodhd.com/api',
      timeout: 30000,
      rateLimit: 60 // EODHD有更高的限制
    };
    this.lastRequestTime = 0;
    this.requestCount = 0;
    
    // 主要加密货币列表 (使用.CC后缀)
    this.majorCryptos = [
      'BTC-USD.CC', 'ETH-USD.CC', 'BNB-USD.CC', 'XRP-USD.CC', 'ADA-USD.CC',
      'SOL-USD.CC', 'DOGE-USD.CC', 'DOT-USD.CC', 'MATIC-USD.CC', 'LTC-USD.CC',
      'SHIB-USD.CC', 'TRX-USD.CC', 'AVAX-USD.CC', 'UNI-USD.CC', 'LINK-USD.CC',
      'ATOM-USD.CC', 'XMR-USD.CC', 'ETC-USD.CC', 'BCH-USD.CC', 'NEAR-USD.CC',
      'ALGO-USD.CC', 'VET-USD.CC', 'ICP-USD.CC', 'THETA-USD.CC', 'FTM-USD.CC',
      'HBAR-USD.CC', 'MANA-USD.CC', 'SAND-USD.CC', 'AXS-USD.CC', 'CRV-USD.CC'
    ];
    
    // 内存缓存替代Redis
    this.cache = new Map();
    this.cacheExpiry = new Map();
  }

  /**
   * 简单内存缓存
   */
  setCache(key, value, ttlSeconds = 600) {
    this.cache.set(key, value);
    this.cacheExpiry.set(key, Date.now() + ttlSeconds * 1000);
  }

  getCache(key) {
    const expiry = this.cacheExpiry.get(key);
    if (!expiry || Date.now() > expiry) {
      this.cache.delete(key);
      this.cacheExpiry.delete(key);
      return null;
    }
    return this.cache.get(key);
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
    
    if (timeSinceLastRequest < 6000) {
      const waitTime = 6000 - timeSinceLastRequest;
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
          'User-Agent': 'SimpleEnhancedCryptoDataService/1.0'
        }
      });
      
      return response.data;
    } catch (error) {
      logger.error(`❌ EODHD API请求失败 [${endpoint}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取市场数据
   */
  async fetchMarketData() {
    logger.info('📊 获取EODHD市场数据...');
    
    try {
      const results = [];
      
      // 获取实时数据
      for (const symbol of this.majorCryptos) {
        try {
          await new Promise(resolve => setTimeout(resolve, 100)); // 100ms延迟避免限频
          
          const data = await this.makeRequest(`real-time/${symbol}`);
          
          if (data && data.code) {
            const price = parseFloat(data.close) || 0;
            const change = parseFloat(data.change) || 0;
            const changePercent = parseFloat(data.change_p) || 0;
            const volume = parseFloat(data.volume) || 0;
            
            // 计算市值 (简化处理，使用价格*流通供应量估算)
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
              price_change_percentage_7d_in_currency: 0, // EODHD实时数据没有7天数据
              circulating_supply: estimatedSupply,
              high_24h: price * 1.05, // 估算
              low_24h: price * 0.95,  // 估算
              last_updated: new Date(data.timestamp * 1000)
            });
            
            logger.info(`✅ ${symbol}: $${price.toLocaleString()} (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%)`);
          }
        } catch (error) {
          logger.error(`❌ 获取 ${symbol} 数据失败:`, error.message);
          continue;
        }
      }

      logger.info(`📈 获取到 ${results.length} 个币种数据`);
      return results;
    } catch (error) {
      logger.error('❌ 获取市场数据失败:', error.message);
      return [];
    }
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
      'NEAR-USD.CC': 1000000000,
      'ALGO-USD.CC': 8000000000,
      'VET-USD.CC': 72000000000,
      'ICP-USD.CC': 500000000,
      'THETA-USD.CC': 1000000000,
      'FTM-USD.CC': 3000000000,
      'HBAR-USD.CC': 50000000000,
      'MANA-USD.CC': 2000000000,
      'SAND-USD.CC': 3000000000,
      'AXS-USD.CC': 100000000,
      'CRV-USD.CC': 2000000000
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
        
        // 扩展字段
        high24h: coin.high_24h,
        low24h: coin.low_24h,
        hiLoRangePct: hiLoRange,
        relativeVolume: 1.0, // 默认值，后续计算
        volume30dAvg: coin.total_volume, // 简化处理
        liquidityScore: this.calculateLiquidityScore(coin.total_volume, coin.market_cap),
        anomalyFlag: false,
        anomalyReason: null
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
   * 管理热门200币池 (简化版)
   */
  async manageHot200Pool(marketData) {
    logger.info('🔥 管理热门200币池...');
    
    try {
      // 按市值排序取前200
      const top200 = marketData
        .filter(d => d.mcapUsd >= 50000000) // 最低50M市值
        .sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0))
        .slice(0, 200);
      
      // 获取当前池
      const currentPool = await this.prisma.cryptoWatchPool.findMany({
        where: { poolType: 'hot200', isActive: true }
      });
      
      const currentSymbols = new Set(currentPool.map(p => p.symbol));
      const newSymbols = new Set(top200.map(d => d.symbol));
      
      // 添加新币种
      const toAdd = top200.filter(d => !currentSymbols.has(d.symbol));
      if (toAdd.length > 0) {
        await this.prisma.cryptoWatchPool.createMany({
          data: toAdd.map(coin => ({
            symbol: coin.symbol,
            poolType: 'hot200',
            entryDate: new Date(),
            entryReason: 'market_cap_top200',
            isActive: true,
            priority: 1
          })),
          skipDuplicates: true
        });
        
        logger.info(`➕ 热门池新增: ${toAdd.length} 个币种`);
      }
      
      // 移除不再符合条件的币种
      const toRemove = currentPool.filter(p => !newSymbols.has(p.symbol));
      if (toRemove.length > 0) {
        await this.prisma.cryptoWatchPool.updateMany({
          where: {
            symbol: { in: toRemove.map(p => p.symbol) },
            poolType: 'hot200',
            isActive: true
          },
          data: {
            isActive: false,
            exitDate: new Date(),
            exitReason: 'market_cap_drop'
          }
        });
        
        logger.info(`➖ 热门池移除: ${toRemove.length} 个币种`);
      }
      
      logger.success(`🔥 热门200池管理完成: 总计 ${top200.length} 个币种`);
      return top200;
      
    } catch (error) {
      logger.error('❌ 管理热门池失败:', error.message);
      return [];
    }
  }

  /**
   * 管理新兴大波动币池 (简化版)
   */
  async manageEmergingPool(marketData) {
    logger.info('⚡ 管理新兴大波动币池...');
    
    try {
      // 识别大波动币种
      const volatileCoins = marketData.filter(coin => {
        const hasVolatility = Math.abs(coin.chg1hPct) >= 8 || Math.abs(coin.chg24hPct) >= 20;
        const hasVolume = coin.volume24hUsd >= 1000000; // 最低100万成交量
        const hasRange = coin.hiLoRangePct >= 15;
        
        return (hasVolatility || hasRange) && hasVolume;
      });
      
      // 获取当前新兴池
      const currentEmerging = await this.prisma.cryptoWatchPool.findMany({
        where: { poolType: 'emerging', isActive: true }
      });
      
      const currentSymbols = new Set(currentEmerging.map(p => p.symbol));
      
      // 添加新的波动币种
      const toAdd = volatileCoins
        .filter(coin => !currentSymbols.has(coin.symbol))
        .slice(0, 50); // 最多50个
      
      if (toAdd.length > 0) {
        await this.prisma.cryptoWatchPool.createMany({
          data: toAdd.map(coin => ({
            symbol: coin.symbol,
            poolType: 'emerging',
            entryDate: new Date(),
            entryReason: 'high_volatility',
            isActive: true,
            priority: Math.max(Math.abs(coin.chg1hPct), Math.abs(coin.chg24hPct))
          })),
          skipDuplicates: true
        });
        
        logger.info(`⚡ 新兴池新增: ${toAdd.length} 个币种`);
      }
      
      // 清理48小时前的币种
      const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
      const toRemove = currentEmerging.filter(p => p.entryDate < twoDaysAgo);
      
      if (toRemove.length > 0) {
        await this.prisma.cryptoWatchPool.updateMany({
          where: {
            symbol: { in: toRemove.map(p => p.symbol) },
            poolType: 'emerging',
            isActive: true
          },
          data: {
            isActive: false,
            exitDate: new Date(),
            exitReason: 'timeout_48h'
          }
        });
        
        logger.info(`⚡ 新兴池清理: ${toRemove.length} 个币种`);
      }
      
      const activeEmerging = await this.prisma.cryptoWatchPool.count({
        where: { poolType: 'emerging', isActive: true }
      });
      
      logger.success(`⚡ 新兴池管理完成: 总计 ${activeEmerging} 个币种`);
      return volatileCoins.map(c => c.symbol);
      
    } catch (error) {
      logger.error('❌ 管理新兴池失败:', error.message);
      return [];
    }
  }

  /**
   * 保存扩展资产数据
   */
  async saveExtendedAssetData(enhancedData) {
    const asOf = new Date();
    
    const records = enhancedData.map(asset => ({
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
      sourceId: 'eodhd_crypto'
    }));

    try {
      await this.prisma.factCryptoAssetIntradayExtended.createMany({
        data: records,
        skipDuplicates: true
      });
      
      logger.success(`💾 保存扩展资产数据: ${records.length} 条`);
      
      // 更新缓存
      this.setCache('latest_assets', records, 300); // 5分钟缓存
      
      return asOf;
    } catch (error) {
      logger.error('❌ 保存扩展资产数据失败:', error.message);
      throw error;
    }
  }

  /**
   * 生成市场总览
   */
  async generateMarketOverview(enhancedData) {
    const asOf = new Date();
    
    const totalMcap = enhancedData.reduce((sum, asset) => sum + (asset.mcapUsd || 0), 0);
    const totalVolume = enhancedData.reduce((sum, asset) => sum + (asset.volume24hUsd || 0), 0);
    
    const btcData = enhancedData.find(asset => asset.symbol === 'BTC');
    const ethData = enhancedData.find(asset => asset.symbol === 'ETH');
    
    // 计算市场广度
    const assetsUp = enhancedData.filter(a => (a.chg24hPct || 0) > 0).length;
    const assetsDown = enhancedData.filter(a => (a.chg24hPct || 0) < 0).length;
    const assetsFlat = enhancedData.filter(a => (a.chg24hPct || 0) === 0).length;
    const totalAssets = enhancedData.length;
    
    // 计算波动性指标
    const volatilities = enhancedData.map(a => Math.abs(a.chg24hPct || 0));
    const avgVolatility = volatilities.reduce((sum, v) => sum + v, 0) / volatilities.length;
    const sortedVolatilities = volatilities.sort((a, b) => a - b);
    const medianVolatility = sortedVolatilities[Math.floor(sortedVolatilities.length / 2)];
    
    const overview = {
      asOf,
      totalMcapUsd: totalMcap,
      totalVolume24hUsd: totalVolume,
      btcDominance: btcData?.dominancePct || 0,
      ethDominance: ethData?.dominancePct || 0,
      stablecoinSupplyUsd: 0, // 简化处理
      stablecoinDelta24hUsd: 0,
      totalAssets,
      assetsUp,
      assetsDown,
      assetsFlat,
      breadthUpPct: (assetsUp / totalAssets) * 100,
      breadthDownPct: (assetsDown / totalAssets) * 100,
      avgVolatility24h: avgVolatility,
      medianVolatility24h: medianVolatility,
      volumeToMcapRatio: totalMcap > 0 ? totalVolume / totalMcap : 0
    };
    
    try {
      await this.prisma.factCryptoMarketOverview.create({
        data: overview
      });
      
      // 更新缓存
      this.setCache('market_overview', overview, 300);
      
      logger.success('📊 市场总览已保存');
      return overview;
    } catch (error) {
      logger.error('❌ 保存市场总览失败:', error.message);
      return overview;
    }
  }

  /**
   * 执行简化增强数据收集
   */
  async executeEnhancedCollection() {
    const startTime = Date.now();
    logger.info('🚀 开始简化增强数据收集任务...');
    
    try {
      // 1. 获取市场数据
      const rawData = await this.fetchMarketData();
      if (rawData.length === 0) {
        throw new Error('未获取到市场数据');
      }

      // 2. 标准化数据
      const normalizedData = this.normalizeData(rawData);
      
      // 3. 管理币池
      const hot200 = await this.manageHot200Pool(normalizedData);
      const emergingSymbols = await this.manageEmergingPool(normalizedData);
      
      // 4. 保存扩展数据
      const asOf = await this.saveExtendedAssetData(normalizedData);
      
      // 5. 生成市场总览
      await this.generateMarketOverview(normalizedData);
      
      const duration = Date.now() - startTime;
      
      logger.success(`✅ 简化增强数据收集完成 [耗时: ${duration}ms]`);
      
      return {
        success: true,
        timestamp: asOf,
        totalAssets: normalizedData.length,
        hot200Count: hot200.length,
        emergingCount: emergingSymbols.length,
        duration
      };
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ 简化增强数据收集失败 [耗时: ${duration}ms]:`, error.message);
      
      return {
        success: false,
        error: error.message,
        duration
      };
    }
  }

  /**
   * 获取池状态
   */
  async getPoolStatus() {
    try {
      const hot200 = await this.prisma.cryptoWatchPool.count({
        where: { poolType: 'hot200', isActive: true }
      });
      
      const emerging = await this.prisma.cryptoWatchPool.count({
        where: { poolType: 'emerging', isActive: true }
      });
      
      return {
        hot200Count: hot200,
        emergingCount: emerging,
        lastUpdate: new Date()
      };
    } catch (error) {
      logger.error('❌ 获取池状态失败:', error.message);
      return null;
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
    this.cache.clear();
    this.cacheExpiry.clear();
    logger.info('🧹 SimpleEnhancedCollector 资源清理完成');
  }
}

export default SimpleEnhancedCollector;




