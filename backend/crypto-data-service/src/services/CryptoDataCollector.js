/**
 * 数字货币数据收集器 - 简化版本
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class CryptoDataCollector {
  constructor() {
    this.prisma = new PrismaClient();
    this.apiConfig = {
      baseURL: 'https://api.coingecko.com/api/v3',
      timeout: 30000,
      rateLimit: 10 // requests per minute
    };
    this.lastRequestTime = 0;
    this.requestCount = 0;
  }

  /**
   * API限频控制
   */
  async rateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    // 每分钟最多10次请求
    if (this.requestCount >= this.apiConfig.rateLimit) {
      const waitTime = 60000 - timeSinceLastRequest;
      if (waitTime > 0) {
        logger.info(`⏳ API限频等待 ${Math.ceil(waitTime / 1000)} 秒...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        this.requestCount = 0;
      }
    }
    
    // 请求间隔至少6秒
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
    logger.debug(`🌐 API请求: ${url}`);
    
    try {
      const response = await axios.get(url, {
        params,
        timeout: this.apiConfig.timeout,
        headers: {
          'User-Agent': 'CryptoDataService/1.0'
        }
      });
      
      return response.data;
    } catch (error) {
      logger.error(`❌ API请求失败: ${error.message}`);
      throw error;
    }
  }

  /**
   * 获取市场数据
   */
  async fetchMarketData() {
    logger.info('📊 开始获取市场数据...');
    
    try {
      const data = await this.makeRequest('/coins/markets', {
        vs_currency: 'usd',
        order: 'market_cap_desc',
        per_page: 100,
        page: 1,
        sparkline: false,
        price_change_percentage: '1h,24h,7d'
      });

      logger.info(`📈 获取到 ${data.length} 个币种数据`);
      return data;
    } catch (error) {
      logger.error('❌ 获取市场数据失败:', error.message);
      return [];
    }
  }

  /**
   * 标准化数据格式
   */
  normalizeMarketData(rawData) {
    return rawData.map(coin => ({
      symbol: coin.symbol.toUpperCase(),
      name: coin.name,
      priceUsd: coin.current_price,
      mcapUsd: coin.market_cap,
      volume24hUsd: coin.total_volume,
      chg1hPct: coin.price_change_percentage_1h_in_currency || 0,
      chg24hPct: coin.price_change_percentage_24h || 0,
      chg7dPct: coin.price_change_percentage_7d_in_currency || 0,
      circulatingSupply: coin.circulating_supply,
      dominancePct: this.calculateDominance(coin.symbol.toUpperCase(), coin.market_cap, rawData)
    }));
  }

  /**
   * 计算市场主导地位
   */
  calculateDominance(symbol, marketCap, allCoins) {
    if (symbol !== 'BTC' && symbol !== 'ETH') return null;
    
    const totalMcap = allCoins.reduce((sum, coin) => sum + (coin.market_cap || 0), 0);
    if (totalMcap === 0) return 0;
    
    return Math.round((marketCap / totalMcap) * 10000) / 100; // 保留2位小数
  }

  /**
   * 过滤和验证数据
   */
  async filterValidAssets(normalizedData) {
    // 获取白名单资产
    const whitelistedAssets = await this.prisma.dimCryptoAsset.findMany({
      where: { isActive: true },
      select: { symbol: true, minLiquidityThreshold: true }
    });
    
    const whitelistMap = new Map(
      whitelistedAssets.map(asset => [asset.symbol, asset.minLiquidityThreshold])
    );

    const validAssets = normalizedData.filter(coin => {
      // 检查白名单
      if (!whitelistMap.has(coin.symbol)) {
        return false;
      }
      
      // 检查流动性
      const minThreshold = whitelistMap.get(coin.symbol);
      if (coin.volume24hUsd < minThreshold) {
        logger.debug(`⚠️ ${coin.symbol} 流动性不足: ${coin.volume24hUsd} < ${minThreshold}`);
        return false;
      }
      
      // 检查数据完整性
      if (!coin.priceUsd || !coin.mcapUsd || coin.priceUsd <= 0 || coin.mcapUsd <= 0) {
        logger.debug(`⚠️ ${coin.symbol} 数据不完整`);
        return false;
      }
      
      return true;
    });

    logger.info(`🔍 数据过滤: ${normalizedData.length} -> ${validAssets.length} 个有效资产`);
    return validAssets;
  }

  /**
   * 保存资产数据到数据库
   */
  async saveAssetData(validAssets) {
    const asOf = new Date();
    
    const assetRecords = validAssets.map(asset => ({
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
      sourceId: 'coingecko_free'
    }));

    try {
      await this.prisma.factCryptoAssetIntraday.createMany({
        data: assetRecords,
        skipDuplicates: true
      });
      
      logger.success(`💾 保存 ${assetRecords.length} 条资产数据`);
      return asOf;
    } catch (error) {
      logger.error('❌ 保存资产数据失败:', error.message);
      throw error;
    }
  }

  /**
   * 计算板块聚合数据
   */
  async calculateSectorAggregates(asOf) {
    logger.info('📈 开始计算板块聚合数据...');
    
    try {
      // 获取板块映射
      const mappings = await this.prisma.mapAssetSector.findMany({
        include: {
          dimCryptoAsset: true,
          dimCryptoSector: true
        }
      });

      // 获取当前资产数据
      const assetData = await this.prisma.factCryptoAssetIntraday.findMany({
        where: { asOf }
      });

      const assetMap = new Map(assetData.map(asset => [asset.symbol, asset]));
      
      // 按板块分组
      const sectorGroups = new Map();
      
      mappings.forEach(mapping => {
        const asset = assetMap.get(mapping.symbol);
        if (!asset) return;
        
        // 检查最小流动性
        if (asset.volume24hUsd < 1000000 || asset.mcapUsd < 10000000) {
          return;
        }
        
        if (!sectorGroups.has(mapping.sectorId)) {
          sectorGroups.set(mapping.sectorId, []);
        }
        
        sectorGroups.get(mapping.sectorId).push(asset);
      });

      // 计算每个板块指标
      const sectorAggregates = [];
      
      for (const [sectorId, assets] of sectorGroups) {
        if (assets.length < 2) {
          logger.debug(`⚠️ 板块 ${sectorId} 样本不足: ${assets.length}`);
          continue;
        }
        
        const totalMcap = assets.reduce((sum, asset) => sum + (asset.mcapUsd || 0), 0);
        const totalVolume = assets.reduce((sum, asset) => sum + (asset.volume24hUsd || 0), 0);
        
        // 市值加权收益
        const capWeighted24h = this.calculateWeightedReturn(assets, 'chg24hPct', 'mcapUsd');
        
        // 等权收益
        const equalWeighted24h = assets.reduce((sum, asset) => sum + (asset.chg24hPct || 0), 0) / assets.length;
        
        sectorAggregates.push({
          asOf,
          sectorId,
          return1hCapw: this.calculateWeightedReturn(assets, 'chg1hPct', 'mcapUsd'),
          return24hCapw: capWeighted24h,
          return7dCapw: this.calculateWeightedReturn(assets, 'chg7dPct', 'mcapUsd'),
          return1hEqw: assets.reduce((sum, asset) => sum + (asset.chg1hPct || 0), 0) / assets.length,
          return24hEqw: equalWeighted24h,
          return7dEqw: assets.reduce((sum, asset) => sum + (asset.chg7dPct || 0), 0) / assets.length,
          turnover24hUsd: totalVolume,
          flowProxyPct: 0, // 简化版本暂不计算
          sampleSize: assets.length
        });
      }

      if (sectorAggregates.length > 0) {
        await this.prisma.factCryptoSectorIntraday.createMany({
          data: sectorAggregates,
          skipDuplicates: true
        });
        
        logger.success(`📊 保存 ${sectorAggregates.length} 个板块聚合数据`);
      }

      return sectorAggregates;
    } catch (error) {
      logger.error('❌ 计算板块聚合失败:', error.message);
      return [];
    }
  }

  /**
   * 计算加权收益率
   */
  calculateWeightedReturn(assets, returnField, weightField) {
    const totalWeight = assets.reduce((sum, asset) => sum + (asset[weightField] || 0), 0);
    if (totalWeight === 0) return 0;
    
    const weightedReturn = assets.reduce((sum, asset) => {
      const weight = (asset[weightField] || 0) / totalWeight;
      const returnValue = asset[returnField] || 0;
      return sum + (weight * returnValue);
    }, 0);
    
    return Math.round(weightedReturn * 10000) / 10000;
  }

  /**
   * 执行完整的数据收集流程
   */
  async collectData() {
    const startTime = Date.now();
    logger.info('🚀 开始数字货币数据收集任务...');
    
    try {
      // 1. 获取原始市场数据
      const rawData = await this.fetchMarketData();
      if (rawData.length === 0) {
        throw new Error('未获取到市场数据');
      }

      // 2. 标准化数据
      const normalizedData = this.normalizeMarketData(rawData);
      
      // 3. 过滤有效资产
      const validAssets = await this.filterValidAssets(normalizedData);
      if (validAssets.length === 0) {
        throw new Error('没有有效的资产数据');
      }

      // 4. 保存资产数据
      const asOf = await this.saveAssetData(validAssets);
      
      // 5. 计算板块聚合
      await this.calculateSectorAggregates(asOf);
      
      const duration = Date.now() - startTime;
      logger.success(`✅ 数据收集完成 [耗时: ${duration}ms, 资产: ${validAssets.length}个]`);
      
      return {
        success: true,
        timestamp: asOf,
        assetCount: validAssets.length,
        duration
      };
      
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`❌ 数据收集失败 [耗时: ${duration}ms]:`, error.message);
      
      return {
        success: false,
        error: error.message,
        duration
      };
    }
  }

  /**
   * 获取系统状态
   */
  async getStatus() {
    try {
      const latestData = await this.prisma.factCryptoAssetIntraday.findFirst({
        orderBy: { asOf: 'desc' }
      });

      const assetCount = latestData ? await this.prisma.factCryptoAssetIntraday.count({
        where: { asOf: latestData.asOf }
      }) : 0;

      const sectorCount = latestData ? await this.prisma.factCryptoSectorIntraday.count({
        where: { asOf: latestData.asOf }
      }) : 0;

      return {
        lastUpdate: latestData?.asOf || null,
        assetCount,
        sectorCount,
        dataAge: latestData ? Math.floor((Date.now() - latestData.asOf.getTime()) / 1000 / 60) : null
      };
    } catch (error) {
      logger.error('❌ 获取状态失败:', error.message);
      return null;
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
    logger.info('🧹 资源清理完成');
  }
}

export default CryptoDataCollector;
