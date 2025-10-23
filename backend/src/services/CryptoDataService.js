/**
 * 数字货币数据抓取与缓存服务
 * 实现20分钟滚动快照、板块聚合计算、Redis缓存等功能
 */

import axios from 'axios';
import Redis from 'ioredis';
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import logger from '../utils/logger.js';

class CryptoDataService {
  constructor() {
    this.prisma = new PrismaClient();
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD || '',
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3
    });
    
    // API配置
    this.apiConfig = {
      coingecko: {
        baseURL: 'https://api.coingecko.com/api/v3',
        rateLimit: 10, // requests per minute
        timeout: 30000
      }
    };
    
    // 缓存TTL配置 (秒)
    this.cacheTTL = {
      overview: 300, // 5分钟
      sectorRanking: 600, // 10分钟
      assetRanking: 600, // 10分钟
      exchangeData: 1200, // 20分钟
      healthCheck: 60 // 1分钟
    };
    
    // 数据质量阈值
    this.thresholds = {
      minMarketCap: 50000000, // 50M USD
      minVolume24h: 2000000, // 2M USD
      maxPriceDeviation: 0.03, // 3%
      maxVolumeDeviation: 0.10, // 10%
      minSectorSampleSize: 3
    };
  }

  /**
   * 主要数据抓取流程 - 每20分钟执行
   */
  async executeDataCollection() {
    const startTime = Date.now();
    const asOf = new Date();
    
    logger.info(`🚀 开始数据抓取任务 [${asOf.toISOString()}]`);
    
    try {
      // 1. 并行抓取各类数据
      const [
        marketData,
        exchangeData,
        derivativesData,
        onchainData
      ] = await Promise.allSettled([
        this.fetchMarketSnapshot(),
        this.fetchExchangeData(),
        this.fetchDerivativesData(),
        this.fetchOnchainData()
      ]);

      // 2. 数据清洗与标准化
      const cleanedMarketData = await this.cleanAndValidateMarketData(marketData.value);
      
      // 3. 写入盘中事实表
      await this.writeIntradayFacts(asOf, cleanedMarketData, exchangeData.value, derivativesData.value, onchainData.value);
      
      // 4. 计算板块聚合
      await this.calculateSectorAggregates(asOf);
      
      // 5. 刷新Redis缓存
      await this.refreshRedisCache(asOf);
      
      // 6. 更新健康检查
      await this.updateHealthCheck(asOf, true);
      
      const duration = Date.now() - startTime;
      logger.info(`✅ 数据抓取任务完成 [耗时: ${duration}ms]`);
      
      return { success: true, duration, timestamp: asOf };
      
    } catch (error) {
      logger.error(`❌ 数据抓取任务失败:`, error);
      await this.updateHealthCheck(asOf, false, error.message);
      throw error;
    }
  }

  /**
   * 抓取市场快照数据 (资产层)
   */
  async fetchMarketSnapshot() {
    const endpoint = '/coins/markets';
    const params = {
      vs_currency: 'usd',
      order: 'market_cap_desc',
      per_page: 250,
      page: 1,
      sparkline: false,
      price_change_percentage: '1h,24h,7d'
    };
    
    const startTime = Date.now();
    
    try {
      const response = await this.makeAPIRequest('coingecko', endpoint, params);
      const latency = Date.now() - startTime;
      
      // 记录原始API响应
      await this.logAPIResponse('coingecko_free', endpoint, params, response.data, 200, latency);
      
      // 转换为标准格式
      const standardizedData = response.data.map(coin => ({
        symbol: coin.symbol.toUpperCase(),
        name: coin.name,
        price_usd: coin.current_price,
        mcap_usd: coin.market_cap,
        volume_24h_usd: coin.total_volume,
        chg_1h_pct: coin.price_change_percentage_1h_in_currency || 0,
        chg_24h_pct: coin.price_change_percentage_24h || 0,
        chg_7d_pct: coin.price_change_percentage_7d_in_currency || 0,
        circulating_supply: coin.circulating_supply,
        dominance_pct: this.calculateDominance(coin.symbol.toUpperCase(), coin.market_cap, response.data)
      }));
      
      logger.info(`📊 获取市场数据: ${standardizedData.length} 个资产`);
      return standardizedData;
      
    } catch (error) {
      const latency = Date.now() - startTime;
      await this.logAPIResponse('coingecko_free', endpoint, params, null, error.response?.status || 0, latency, error.message);
      throw error;
    }
  }

  /**
   * 抓取交易所数据
   */
  async fetchExchangeData() {
    const endpoint = '/exchanges';
    const params = { per_page: 50, page: 1 };
    
    try {
      const response = await this.makeAPIRequest('coingecko', endpoint, params);
      
      const exchangeData = response.data.map(exchange => ({
        exchange_id: exchange.id,
        spot_volume_24h_usd: exchange.trade_volume_24h_btc * 45000, // 近似USD转换
        market_share_pct: 0, // 需要后续计算
        trust_score: exchange.trust_score
      }));
      
      logger.info(`🏢 获取交易所数据: ${exchangeData.length} 个交易所`);
      return exchangeData;
      
    } catch (error) {
      logger.warn('⚠️ 交易所数据获取失败:', error.message);
      return [];
    }
  }

  /**
   * 抓取衍生品数据 (模拟实现)
   */
  async fetchDerivativesData() {
    // 注: CoinGecko免费API不提供衍生品数据，这里返回空数组
    // 实际实现需要集成如Binance、OKX等交易所API
    logger.info('📈 衍生品数据: 使用模拟数据');
    return [];
  }

  /**
   * 抓取链上/稳定币数据 (模拟实现)
   */
  async fetchOnchainData() {
    // 注: 需要集成如DefiLlama、Glassnode等API
    logger.info('⛓️ 链上数据: 使用模拟数据');
    return [];
  }

  /**
   * 数据清洗与验证
   */
  async cleanAndValidateMarketData(rawData) {
    if (!rawData || !Array.isArray(rawData)) {
      throw new Error('Invalid market data format');
    }

    // 获取资产白名单
    const whitelistedAssets = await this.prisma.dim_crypto_asset.findMany({
      where: { is_active: true },
      select: { symbol: true, min_liquidity_threshold: true }
    });
    
    const whitelistMap = new Map(
      whitelistedAssets.map(asset => [asset.symbol, asset.min_liquidity_threshold])
    );

    const cleanedData = rawData.filter(coin => {
      // 检查是否在白名单中
      if (!whitelistMap.has(coin.symbol)) {
        return false;
      }
      
      // 检查流动性阈值
      const minThreshold = whitelistMap.get(coin.symbol);
      if (coin.volume_24h_usd < minThreshold) {
        return false;
      }
      
      // 检查数据完整性
      if (!coin.price_usd || !coin.mcap_usd || coin.price_usd <= 0 || coin.mcap_usd <= 0) {
        return false;
      }
      
      // 检查异常值
      if (Math.abs(coin.chg_24h_pct) > 100) { // 24小时涨跌幅超过100%
        logger.warn(`⚠️ 异常涨跌幅: ${coin.symbol} ${coin.chg_24h_pct}%`);
      }
      
      return true;
    });

    logger.info(`🧹 数据清洗完成: ${rawData.length} -> ${cleanedData.length} 个资产`);
    return cleanedData;
  }

  /**
   * 写入盘中事实表
   */
  async writeIntradayFacts(asOf, marketData, exchangeData, derivativesData, onchainData) {
    const operations = [];

    // 写入资产层数据
    if (marketData && marketData.length > 0) {
      // 先确保币种基础数据存在
      for (const asset of marketData) {
        try {
          await this.prisma.dimCryptoAsset.upsert({
            where: { symbol: asset.symbol },
            update: {
              name: asset.name,
              isActive: true
            },
            create: {
              symbol: asset.symbol,
              name: asset.name,
              isActive: true
            }
          });
        } catch (error) {
          logger.warn(`⚠️ 币种基础数据创建失败 [${asset.symbol}]:`, error.message);
        }
      }

      const assetInserts = marketData.map(asset => ({
        asOf: asOf,
        symbol: asset.symbol,
        priceUsd: asset.price_usd,
        mcapUsd: asset.mcap_usd,
        volume24hUsd: asset.volume_24h_usd,
        chg1hPct: asset.chg_1h_pct,
        chg24hPct: asset.chg_24h_pct,
        chg7dPct: asset.chg_7d_pct,
        circulatingSupply: asset.circulating_supply,
        dominancePct: asset.dominance_pct,
        sourceId: 'coingecko_free'
      }));

      operations.push(
        this.prisma.factCryptoAssetIntraday.createMany({
          data: assetInserts,
          skipDuplicates: true
        })
      );
    }

    // 写入交易所层数据
    if (exchangeData && exchangeData.length > 0) {
      const exchangeInserts = exchangeData.map(exchange => ({
        as_of: asOf,
        exchange_id: exchange.exchange_id,
        spot_volume_24h_usd: exchange.spot_volume_24h_usd,
        deriv_volume_24h_usd: null,
        market_share_pct: exchange.market_share_pct,
        source_id: 'coingecko_free'
      }));

      operations.push(
        this.prisma.factCryptoExchangeIntraday.createMany({
          data: exchangeInserts,
          skipDuplicates: true
        })
      );
    }

    await Promise.all(operations);
    logger.info(`💾 写入盘中数据: ${marketData?.length || 0} 资产, ${exchangeData?.length || 0} 交易所`);
  }

  /**
   * 计算板块聚合数据
   */
  async calculateSectorAggregates(asOf) {
    // 获取板块映射关系
    const sectorMappings = await this.prisma.map_asset_sector.findMany({
      include: {
        dim_crypto_asset: true,
        dim_crypto_sector: true
      }
    });

    // 获取当前时间窗口的资产数据
    const assetData = await this.prisma.fact_crypto_asset_intraday.findMany({
      where: {
        as_of: asOf
      }
    });

    const assetDataMap = new Map(
      assetData.map(asset => [asset.symbol, asset])
    );

    // 按板块分组计算
    const sectorGroups = new Map();
    
    sectorMappings.forEach(mapping => {
      const asset = assetDataMap.get(mapping.symbol);
      if (!asset) return;
      
      // 检查流动性阈值
      if (asset.volume_24h_usd < this.thresholds.minVolume24h || 
          asset.mcap_usd < this.thresholds.minMarketCap) {
        return;
      }
      
      if (!sectorGroups.has(mapping.sector_id)) {
        sectorGroups.set(mapping.sector_id, []);
      }
      
      sectorGroups.get(mapping.sector_id).push({
        ...asset,
        weight_rule: mapping.weight_rule,
        custom_weight: mapping.custom_weight
      });
    });

    // 计算每个板块的聚合指标
    const sectorAggregates = [];
    
    for (const [sectorId, assets] of sectorGroups) {
      if (assets.length < this.thresholds.minSectorSampleSize) {
        logger.warn(`⚠️ 板块样本不足: ${sectorId} (${assets.length} < ${this.thresholds.minSectorSampleSize})`);
        continue;
      }
      
      const aggregate = this.calculateSectorMetrics(sectorId, assets);
      aggregate.as_of = asOf;
      aggregate.sample_size = assets.length;
      
      sectorAggregates.push(aggregate);
    }

    // 写入板块聚合数据
    if (sectorAggregates.length > 0) {
      await this.prisma.fact_crypto_sector_intraday.createMany({
        data: sectorAggregates,
        skipDuplicates: true
      });
    }

    logger.info(`📈 计算板块聚合: ${sectorAggregates.length} 个板块`);
    return sectorAggregates;
  }

  /**
   * 计算单个板块的指标
   */
  calculateSectorMetrics(sectorId, assets) {
    const totalMarketCap = assets.reduce((sum, asset) => sum + (asset.mcap_usd || 0), 0);
    const totalVolume = assets.reduce((sum, asset) => sum + (asset.volume_24h_usd || 0), 0);
    
    // 市值加权收益率
    const capWeightedReturns = {
      return_1h_capw: this.calculateWeightedReturn(assets, 'chg_1h_pct', 'mcap_usd'),
      return_24h_capw: this.calculateWeightedReturn(assets, 'chg_24h_pct', 'mcap_usd'),
      return_7d_capw: this.calculateWeightedReturn(assets, 'chg_7d_pct', 'mcap_usd')
    };
    
    // 等权收益率
    const equalWeightedReturns = {
      return_1h_eqw: this.calculateEqualWeightedReturn(assets, 'chg_1h_pct'),
      return_24h_eqw: this.calculateEqualWeightedReturn(assets, 'chg_24h_pct'),
      return_7d_eqw: this.calculateEqualWeightedReturn(assets, 'chg_7d_pct')
    };
    
    // 资金流代理指标 (成交偏离度)
    const flowProxy = this.calculateFlowProxy(sectorId, totalVolume);
    
    return {
      sector_id: sectorId,
      ...capWeightedReturns,
      ...equalWeightedReturns,
      turnover_24h_usd: totalVolume,
      flow_proxy_pct: flowProxy
    };
  }

  /**
   * 计算市值加权收益率
   */
  calculateWeightedReturn(assets, returnField, weightField) {
    const totalWeight = assets.reduce((sum, asset) => sum + (asset[weightField] || 0), 0);
    
    if (totalWeight === 0) return 0;
    
    const weightedReturn = assets.reduce((sum, asset) => {
      const weight = (asset[weightField] || 0) / totalWeight;
      const returnValue = asset[returnField] || 0;
      return sum + (weight * returnValue);
    }, 0);
    
    return Math.round(weightedReturn * 10000) / 10000; // 保留4位小数
  }

  /**
   * 计算等权收益率
   */
  calculateEqualWeightedReturn(assets, returnField) {
    const validAssets = assets.filter(asset => asset[returnField] !== null && asset[returnField] !== undefined);
    
    if (validAssets.length === 0) return 0;
    
    const totalReturn = validAssets.reduce((sum, asset) => sum + (asset[returnField] || 0), 0);
    const avgReturn = totalReturn / validAssets.length;
    
    return Math.round(avgReturn * 10000) / 10000; // 保留4位小数
  }

  /**
   * 计算资金流代理指标 (成交偏离度)
   */
  async calculateFlowProxy(sectorId, currentVolume) {
    // 获取过去7天的平均成交额
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    try {
      const historicalData = await this.prisma.fact_crypto_sector_intraday.findMany({
        where: {
          sector_id: sectorId,
          as_of: {
            gte: sevenDaysAgo
          }
        },
        select: {
          turnover_24h_usd: true
        }
      });
      
      if (historicalData.length === 0) return 0;
      
      const avgVolume = historicalData.reduce((sum, record) => 
        sum + (record.turnover_24h_usd || 0), 0) / historicalData.length;
      
      if (avgVolume === 0) return 0;
      
      const deviation = ((currentVolume - avgVolume) / avgVolume) * 100;
      return Math.round(deviation * 100) / 100; // 保留2位小数
      
    } catch (error) {
      logger.warn(`⚠️ 计算资金流代理失败 [${sectorId}]:`, error.message);
      return 0;
    }
  }

  /**
   * 刷新Redis缓存
   */
  async refreshRedisCache(asOf) {
    const cacheOperations = [];

    try {
      // 1. 全市场概览
      const marketOverview = await this.generateMarketOverview(asOf);
      cacheOperations.push(
        this.redis.setex('crypto:overview:now', this.cacheTTL.overview, JSON.stringify(marketOverview))
      );

      // 2. 板块排行榜
      const sectorRankings = await this.generateSectorRankings(asOf);
      for (const [key, data] of Object.entries(sectorRankings)) {
        cacheOperations.push(
          this.redis.setex(`crypto:sector:top:${key}`, this.cacheTTL.sectorRanking, JSON.stringify(data))
        );
      }

      // 3. 资产排行榜
      const assetRankings = await this.generateAssetRankings(asOf);
      for (const [key, data] of Object.entries(assetRankings)) {
        cacheOperations.push(
          this.redis.setex(`crypto:asset:top:${key}`, this.cacheTTL.assetRanking, JSON.stringify(data))
        );
      }

      await Promise.all(cacheOperations);
      logger.info(`🗄️ Redis缓存刷新完成: ${cacheOperations.length} 个键`);

    } catch (error) {
      logger.error('❌ Redis缓存刷新失败:', error);
    }
  }

  /**
   * 生成市场概览数据
   */
  async generateMarketOverview(asOf) {
    const assetData = await this.prisma.fact_crypto_asset_intraday.findMany({
      where: { as_of: asOf }
    });

    const totalMcap = assetData.reduce((sum, asset) => sum + (asset.mcap_usd || 0), 0);
    const totalVolume = assetData.reduce((sum, asset) => sum + (asset.volume_24h_usd || 0), 0);
    
    const btcData = assetData.find(asset => asset.symbol === 'BTC');
    const ethData = assetData.find(asset => asset.symbol === 'ETH');

    return {
      total_mcap_usd: totalMcap,
      total_volume_24h_usd: totalVolume,
      btc_dominance: btcData?.dominance_pct || 0,
      eth_dominance: ethData?.dominance_pct || 0,
      stablecoin_supply_total: 0, // 待实现
      ex_netflow_total: 0, // 待实现
      last_update_ts: asOf.toISOString(),
      asset_count: assetData.length
    };
  }

  /**
   * 生成板块排行榜
   */
  async generateSectorRankings(asOf) {
    const sectorData = await this.prisma.fact_crypto_sector_intraday.findMany({
      where: { as_of: asOf },
      include: {
        dim_crypto_sector: true
      },
      orderBy: { return_24h_capw: 'desc' }
    });

    return {
      return_24h_capw: sectorData.slice(0, 10).map(sector => ({
        sector_id: sector.sector_id,
        sector_name: sector.dim_crypto_sector.sector_name,
        return_pct: sector.return_24h_capw,
        turnover_usd: sector.turnover_24h_usd,
        sample_size: sector.sample_size
      })),
      return_24h_eqw: sectorData.sort((a, b) => (b.return_24h_eqw || 0) - (a.return_24h_eqw || 0)).slice(0, 10),
      flow_proxy: sectorData.sort((a, b) => (b.flow_proxy_pct || 0) - (a.flow_proxy_pct || 0)).slice(0, 10),
      turnover: sectorData.sort((a, b) => (b.turnover_24h_usd || 0) - (a.turnover_24h_usd || 0)).slice(0, 10)
    };
  }

  /**
   * 生成资产排行榜
   */
  async generateAssetRankings(asOf) {
    const assetData = await this.prisma.fact_crypto_asset_intraday.findMany({
      where: { as_of: asOf },
      orderBy: { chg_24h_pct: 'desc' }
    });

    return {
      gainers_24h: assetData.slice(0, 20).map(asset => ({
        symbol: asset.symbol,
        price_usd: asset.price_usd,
        chg_24h_pct: asset.chg_24h_pct,
        volume_24h_usd: asset.volume_24h_usd,
        mcap_usd: asset.mcap_usd
      })),
      losers_24h: assetData.slice(-20).reverse(),
      turnover: assetData.sort((a, b) => (b.volume_24h_usd || 0) - (a.volume_24h_usd || 0)).slice(0, 20)
    };
  }

  /**
   * 更新健康检查状态
   */
  async updateHealthCheck(timestamp, success, errorMessage = null) {
    const healthData = {
      last_update_ts: timestamp.toISOString(),
      success: success,
      error_message: errorMessage
    };

    await this.redis.setex('crypto:last_ok_ts', this.cacheTTL.healthCheck, JSON.stringify(healthData));
  }

  /**
   * 计算市场主导地位
   */
  calculateDominance(symbol, marketCap, allCoins) {
    if (symbol !== 'BTC' && symbol !== 'ETH') return null;
    
    const totalMcap = allCoins.reduce((sum, coin) => sum + (coin.market_cap || 0), 0);
    
    if (totalMcap === 0) return 0;
    
    const dominance = (marketCap / totalMcap) * 100;
    return Math.round(dominance * 100) / 100; // 保留2位小数
  }

  /**
   * 发起API请求
   */
  async makeAPIRequest(provider, endpoint, params = {}) {
    const config = this.apiConfig[provider];
    if (!config) {
      throw new Error(`Unknown API provider: ${provider}`);
    }

    const url = `${config.baseURL}${endpoint}`;
    
    const response = await axios.get(url, {
      params,
      timeout: config.timeout,
      proxy: false,  // 禁用代理
      headers: {
        'User-Agent': 'Financial-Insight-JP/1.0'
      }
    });

    return response;
  }

  /**
   * 记录API响应日志
   */
  async logAPIResponse(sourceId, endpoint, params, payload, status, latency, errorMessage = null) {
    const paramsHash = crypto.createHash('md5').update(JSON.stringify(params)).digest('hex');
    
    try {
      await this.prisma.raw_api_response.create({
        data: {
          as_of: new Date(),
          source_id: sourceId,
          endpoint: endpoint,
          params_hash: paramsHash,
          payload_json: payload ? JSON.stringify(payload) : null,
          status: status,
          latency_ms: latency,
          error_message: errorMessage
        }
      });
    } catch (error) {
      logger.warn('⚠️ API日志记录失败:', error.message);
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.prisma.$disconnect();
    await this.redis.disconnect();
    logger.info('🧹 CryptoDataService 资源清理完成');
  }
}

export default CryptoDataService;

