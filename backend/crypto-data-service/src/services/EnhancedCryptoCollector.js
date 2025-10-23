/**
 * 增强版数字货币数据收集器
 * 支持热门200币池 + 新兴大波动币池 + K线 + 技术指标
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class EnhancedCryptoCollector {
  constructor() {
    this.prisma = new PrismaClient();
    this.apiConfig = {
      baseURL: 'https://api.coingecko.com/api/v3',
      timeout: 30000,
      rateLimit: 10
    };
    this.lastRequestTime = 0;
    this.requestCount = 0;
    
    // 池管理配置
    this.poolConfig = {
      hot200: {
        maxSize: 200,
        minMarketCap: 100000000, // 100M USD
        minVolume30d: 5000000,   // 5M USD
        topByMcap: 170,          // 前170按市值直接入池
        diversitySlots: 30       // 30个多样性席位
      },
      emerging: {
        maxSize: 60,
        minVolume24h: 1000000,   // 1M USD
        thresholds: {
          chg1hPct: 8,           // 1小时涨跌幅 >= 8%
          chg24hPct: 20,         // 24小时涨跌幅 >= 20%
          relativeVolume: 2.0,   // 相对成交量 >= 2倍
          hiLoRange: 15,         // 日内振幅 >= 15%
          oiChange24h: 20        // OI变化 >= 20%
        },
        exitHours: 48            // 48小时后自动退出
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
    
    const url = `${this.apiConfig.baseURL}${endpoint}`;
    
    try {
      const response = await axios.get(url, {
        params,
        timeout: this.apiConfig.timeout,
        headers: {
          'User-Agent': 'EnhancedCryptoDataService/1.0'
        }
      });
      
      return response.data;
    } catch (error) {
      logger.error(`❌ API请求失败 [${endpoint}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取扩展市场数据
   */
  async fetchExtendedMarketData() {
    logger.info('📊 获取扩展市场数据...');
    
    try {
      // 获取更多币种数据 (前500)
      const data = await this.makeRequest('/coins/markets', {
        vs_currency: 'usd',
        order: 'market_cap_desc',
        per_page: 250,
        page: 1,
        sparkline: false,
        price_change_percentage: '1h,24h,7d',
        include_24hr_vol: true,
        include_24hr_change: true
      });

      logger.info(`📈 获取到 ${data.length} 个币种的扩展数据`);
      return data;
    } catch (error) {
      logger.error('❌ 获取扩展市场数据失败:', error.message);
      return [];
    }
  }

  /**
   * 标准化并扩展数据
   */
  normalizeExtendedData(rawData) {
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
        ath: coin.ath,
        athDate: coin.ath_date ? new Date(coin.ath_date) : null,
        atl: coin.atl,
        atlDate: coin.atl_date ? new Date(coin.atl_date) : null,
        
        // 计算相对成交量 (需要历史数据)
        relativeVolume: null, // 稍后计算
        volume30dAvg: null,   // 稍后计算
        
        // 流动性评分 (基于成交量和市值)
        liquidityScore: this.calculateLiquidityScore(coin.total_volume, coin.market_cap),
        
        // 异常检测
        anomalyFlag: this.detectAnomaly(coin),
        anomalyReason: null
      };
    });
  }

  /**
   * 计算流动性评分
   */
  calculateLiquidityScore(volume, marketCap) {
    if (!volume || !marketCap || volume <= 0 || marketCap <= 0) return 0;
    
    const turnoverRatio = volume / marketCap;
    
    // 基于换手率的流动性评分 (0-100)
    if (turnoverRatio >= 0.1) return 100;      // >= 10% 换手率
    if (turnoverRatio >= 0.05) return 80;      // >= 5% 换手率
    if (turnoverRatio >= 0.02) return 60;      // >= 2% 换手率
    if (turnoverRatio >= 0.01) return 40;      // >= 1% 换手率
    if (turnoverRatio >= 0.005) return 20;     // >= 0.5% 换手率
    
    return Math.max(0, turnoverRatio * 2000);  // 线性映射
  }

  /**
   * 异常检测
   */
  detectAnomaly(coin) {
    // 检测极端价格变动
    const chg24h = Math.abs(coin.price_change_percentage_24h || 0);
    const volume = coin.total_volume || 0;
    const marketCap = coin.market_cap || 0;
    
    // 异常条件
    const extremeChange = chg24h > 50; // 24小时变动超过50%
    const lowVolume = volume < marketCap * 0.001; // 成交量过低
    const suspiciousRatio = volume > marketCap * 2; // 成交量异常高
    
    return extremeChange && (lowVolume || suspiciousRatio);
  }

  /**
   * 计算相对成交量
   */
  async calculateRelativeVolumes(normalizedData) {
    logger.info('📊 计算相对成交量...');
    
    const symbols = normalizedData.map(d => d.symbol);
    
    // 获取30天历史平均成交量
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    try {
      const historicalVolumes = await this.prisma.factCryptoAssetIntraday.groupBy({
        by: ['symbol'],
        where: {
          symbol: { in: symbols },
          asOf: { gte: thirtyDaysAgo },
          volume24hUsd: { not: null }
        },
        _avg: {
          volume24hUsd: true
        }
      });
      
      const volumeMap = new Map(
        historicalVolumes.map(h => [h.symbol, h._avg.volume24hUsd])
      );
      
      // 更新相对成交量
      normalizedData.forEach(data => {
        const avgVolume = volumeMap.get(data.symbol);
        if (avgVolume && avgVolume > 0) {
          data.volume30dAvg = avgVolume;
          data.relativeVolume = data.volume24hUsd / avgVolume;
        }
      });
      
      logger.info(`✅ 计算了 ${volumeMap.size} 个币种的相对成交量`);
      
    } catch (error) {
      logger.warn('⚠️ 计算相对成交量失败:', error.message);
    }
    
    return normalizedData;
  }

  /**
   * 管理热门200币池
   */
  async manageHot200Pool(marketData) {
    logger.info('🔥 管理热门200币池...');
    
    const config = this.poolConfig.hot200;
    
    // 按市值排序，取前170
    const topByMcap = marketData
      .filter(d => d.mcapUsd >= config.minMarketCap)
      .sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0))
      .slice(0, config.topByMcap);
    
    // 剩余30个席位按多样性选择
    const remaining = marketData
      .filter(d => !topByMcap.find(t => t.symbol === d.symbol))
      .filter(d => d.mcapUsd >= config.minMarketCap && d.volume24hUsd >= config.minVolume30d)
      .sort((a, b) => (b.volume24hUsd || 0) - (a.volume24hUsd || 0))
      .slice(0, config.diversitySlots);
    
    const newHot200 = [...topByMcap, ...remaining];
    
    // 获取当前池状态
    const currentPool = await this.prisma.cryptoWatchPool.findMany({
      where: { poolType: 'hot200', isActive: true }
    });
    
    const currentSymbols = new Set(currentPool.map(p => p.symbol));
    const newSymbols = new Set(newHot200.map(d => d.symbol));
    
    // 找出需要添加和移除的币种
    const toAdd = newHot200.filter(d => !currentSymbols.has(d.symbol));
    const toRemove = currentPool.filter(p => !newSymbols.has(p.symbol));
    
    // 添加新币种
    if (toAdd.length > 0) {
      await this.prisma.cryptoWatchPool.createMany({
        data: toAdd.map(coin => ({
          symbol: coin.symbol,
          poolType: 'hot200',
          entryDate: new Date(),
          entryReason: coin.mcapUsd >= config.minMarketCap ? 'market_cap' : 'diversity',
          isActive: true,
          priority: topByMcap.includes(coin) ? 1 : 2
        })),
        skipDuplicates: true
      });
      
      logger.info(`➕ 热门池新增: ${toAdd.map(c => c.symbol).join(', ')}`);
    }
    
    // 移除币种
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
          exitReason: 'rebalance'
        }
      });
      
      logger.info(`➖ 热门池移除: ${toRemove.map(p => p.symbol).join(', ')}`);
    }
    
    logger.success(`🔥 热门200池管理完成: 总计 ${newHot200.length} 个币种`);
    return newHot200;
  }

  /**
   * 管理新兴大波动币池
   */
  async manageEmergingPool(marketData) {
    logger.info('⚡ 管理新兴大波动币池...');
    
    const config = this.poolConfig.emerging;
    const thresholds = config.thresholds;
    
    // 识别符合条件的币种
    const candidates = marketData.filter(coin => {
      if (coin.volume24hUsd < config.minVolume24h) return false;
      
      const triggers = [
        Math.abs(coin.chg1hPct) >= thresholds.chg1hPct,
        Math.abs(coin.chg24hPct) >= thresholds.chg24hPct,
        coin.relativeVolume >= thresholds.relativeVolume,
        coin.hiLoRangePct >= thresholds.hiLoRange
      ];
      
      return triggers.some(t => t);
    });
    
    // 获取当前新兴池
    const currentEmerging = await this.prisma.cryptoWatchPool.findMany({
      where: { poolType: 'emerging', isActive: true }
    });
    
    const currentSymbols = new Set(currentEmerging.map(p => p.symbol));
    
    // 添加新的候选币种
    const toAdd = candidates.filter(coin => !currentSymbols.has(coin.symbol));
    
    if (toAdd.length > 0) {
      const newEntries = toAdd.slice(0, config.maxSize - currentEmerging.length);
      
      await this.prisma.cryptoWatchPool.createMany({
        data: newEntries.map(coin => {
          let reason = [];
          if (Math.abs(coin.chg1hPct) >= thresholds.chg1hPct) reason.push('1h_volatility');
          if (Math.abs(coin.chg24hPct) >= thresholds.chg24hPct) reason.push('24h_volatility');
          if (coin.relativeVolume >= thresholds.relativeVolume) reason.push('volume_spike');
          if (coin.hiLoRangePct >= thresholds.hiLoRange) reason.push('intraday_range');
          
          return {
            symbol: coin.symbol,
            poolType: 'emerging',
            entryDate: new Date(),
            entryReason: reason.join(','),
            isActive: true,
            priority: Math.max(Math.abs(coin.chg1hPct), Math.abs(coin.chg24hPct))
          };
        }),
        skipDuplicates: true
      });
      
      logger.info(`⚡ 新兴池新增: ${newEntries.map(c => c.symbol).join(', ')}`);
    }
    
    // 检查退出条件 (48小时后且不再满足条件)
    const exitThreshold = new Date(Date.now() - config.exitHours * 60 * 60 * 1000);
    
    const toExit = currentEmerging.filter(pool => {
      if (pool.entryDate < exitThreshold) {
        const coin = candidates.find(c => c.symbol === pool.symbol);
        return !coin; // 不再满足条件
      }
      return false;
    });
    
    if (toExit.length > 0) {
      await this.prisma.cryptoWatchPool.updateMany({
        where: {
          symbol: { in: toExit.map(p => p.symbol) },
          poolType: 'emerging',
          isActive: true
        },
        data: {
          isActive: false,
          exitDate: new Date(),
          exitReason: 'timeout_or_criteria_not_met'
        }
      });
      
      logger.info(`⚡ 新兴池退出: ${toExit.map(p => p.symbol).join(', ')}`);
    }
    
    // 获取更新后的新兴池
    const updatedEmerging = await this.prisma.cryptoWatchPool.findMany({
      where: { poolType: 'emerging', isActive: true }
    });
    
    logger.success(`⚡ 新兴池管理完成: 总计 ${updatedEmerging.length} 个币种`);
    return updatedEmerging.map(p => p.symbol);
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
      
      // 扩展字段
      high24h: asset.high24h,
      low24h: asset.low24h,
      hiLoRangePct: asset.hiLoRangePct,
      relativeVolume: asset.relativeVolume,
      volume30dAvg: asset.volume30dAvg,
      liquidityScore: asset.liquidityScore,
      anomalyFlag: asset.anomalyFlag,
      anomalyReason: asset.anomalyReason,
      
      sourceId: 'coingecko_free'
    }));

    try {
      await this.prisma.factCryptoAssetIntradayExtended.createMany({
        data: records,
        skipDuplicates: true
      });
      
      logger.success(`💾 保存扩展资产数据: ${records.length} 条`);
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
    const medianVolatility = volatilities.sort((a, b) => a - b)[Math.floor(volatilities.length / 2)];
    
    const overview = {
      asOf,
      totalMcapUsd: totalMcap,
      totalVolume24hUsd: totalVolume,
      btcDominance: btcData?.dominancePct || 0,
      ethDominance: ethData?.dominancePct || 0,
      
      // 稳定币数据 (暂时为0，需要专门抓取)
      stablecoinSupplyUsd: 0,
      stablecoinDelta24hUsd: 0,
      
      // 市场广度
      totalAssets,
      assetsUp,
      assetsDown,
      assetsFlat,
      breadthUpPct: (assetsUp / totalAssets) * 100,
      breadthDownPct: (assetsDown / totalAssets) * 100,
      
      // 波动性
      avgVolatility24h: avgVolatility,
      medianVolatility24h: medianVolatility,
      
      // 成交量比率
      volumeToMcapRatio: totalMcap > 0 ? totalVolume / totalMcap : 0
    };
    
    try {
      await this.prisma.factCryptoMarketOverview.create({
        data: overview
      });
      
      logger.success('📊 市场总览已保存');
      return overview;
    } catch (error) {
      logger.error('❌ 保存市场总览失败:', error.message);
      return overview;
    }
  }

  /**
   * 执行增强数据收集
   */
  async executeEnhancedCollection() {
    const startTime = Date.now();
    logger.info('🚀 开始增强数据收集任务...');
    
    try {
      // 1. 获取扩展市场数据
      const rawData = await this.fetchExtendedMarketData();
      if (rawData.length === 0) {
        throw new Error('未获取到市场数据');
      }

      // 2. 标准化数据
      const normalizedData = this.normalizeExtendedData(rawData);
      
      // 3. 计算相对成交量
      const enhancedData = await this.calculateRelativeVolumes(normalizedData);
      
      // 4. 管理币池
      const hot200 = await this.manageHot200Pool(enhancedData);
      const emergingSymbols = await this.manageEmergingPool(enhancedData);
      
      // 5. 保存扩展数据
      const asOf = await this.saveExtendedAssetData(enhancedData);
      
      // 6. 生成市场总览
      await this.generateMarketOverview(enhancedData);
      
      const duration = Date.now() - startTime;
      
      logger.success(`✅ 增强数据收集完成 [耗时: ${duration}ms]`);
      logger.info(`📊 数据统计: 总计 ${enhancedData.length}, 热门池 ${hot200.length}, 新兴池 ${emergingSymbols.length}`);
      
      return {
        success: true,
        timestamp: asOf,
        totalAssets: enhancedData.length,
        hot200Count: hot200.length,
        emergingCount: emergingSymbols.length,
        duration
      };
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ 增强数据收集失败 [耗时: ${duration}ms]:`, error.message);
      
      return {
        success: false,
        error: error.message,
        duration
      };
    }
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
    logger.info('🧹 EnhancedCryptoCollector 资源清理完成');
  }
}

export default EnhancedCryptoCollector;




