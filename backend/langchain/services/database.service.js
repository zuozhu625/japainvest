/**
 * 数据库查询服务
 * 提供对PostgreSQL和Redis的数据访问功能
 * 专门为每日数字货币行情分析智能体设计
 */

import { PrismaClient } from '@prisma/client';
import Redis from 'redis';

class DatabaseService {
  constructor() {
    this.prisma = null;
    this.redis = null;
    this.isConnected = false;
  }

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
      // 初始化 Prisma 客户端
      this.prisma = new PrismaClient({
        log: ['error', 'warn'],
        errorFormat: 'pretty',
      });

      // 初始化 Redis 客户端
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
      this.redis = Redis.createClient({
        url: redisUrl,
        retry_strategy: (options) => {
          if (options.error && options.error.code === 'ECONNREFUSED') {
            console.error('Redis服务器拒绝连接');
            return new Error('Redis服务器拒绝连接');
          }
          if (options.total_retry_time > 1000 * 60 * 60) {
            return new Error('重试时间已用尽');
          }
          if (options.attempt > 10) {
            return undefined;
          }
          return Math.min(options.attempt * 100, 3000);
        }
      });

      await this.redis.connect();
      await this.prisma.$connect();
      
      this.isConnected = true;
      console.log('✅ 数据库连接初始化成功');
    } catch (error) {
      console.error('❌ 数据库连接初始化失败:', error);
      throw error;
    }
  }

  /**
   * 获取市场总览数据
   * @param {string} date - 日期 (YYYY-MM-DD)
   * @returns {Object} 市场总览数据
   */
  async getMarketOverview(date) {
    try {
      const query = `
        SELECT 
          date,
          "totalMcapUsd" as total_mcap_usd,
          "totalVolumeUsd" as total_volume_usd,
          "btcDominance" as btc_dominance,
          "ethDominance" as eth_dominance,
          "breadthAdvPct" as breadth_adv_pct,
          "stablecoinSupplyTotalUsd" as stablecoin_supply_usd,
          "exNetflowTotalUsd" as ex_netflow_total_usd
        FROM fact_crypto_market_daily 
        WHERE date = $1::date
        ORDER BY date DESC
        LIMIT 1
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date);
      return result[0] || null;
    } catch (error) {
      console.error('获取市场总览数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取核心币种数据
   * @param {string} date - 日期
   * @param {Array} symbols - 币种符号数组
   * @returns {Array} 核心币种数据
   */
  async getCoreAssetsData(date, symbols = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'AVAX', 'TON', 'DOGE']) {
    try {
      const symbolsStr = symbols.map(s => `'${s}'`).join(',');
      
      const query = `
        SELECT 
          a.date,
          a.symbol,
          a."closeUsd" as close_usd,
          a."ret1dPct" as ret_1d_pct,
          a."volumeUsd" as volume_usd,
          a."oiUsd" as oi_usd,
          a."fundingAvg" as funding_avg
        FROM fact_crypto_asset_daily a
        WHERE a.date = $1::date AND a.symbol IN (${symbolsStr})
        ORDER BY a.symbol
      `;
      
      return await this.prisma.$queryRawUnsafe(query, date);
    } catch (error) {
      console.error('获取核心币种数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取板块数据
   * @param {string} date - 日期
   * @param {number} limit - 返回数量限制
   * @returns {Array} 板块数据
   */
  async getSectorData(date, limit = 10) {
    try {
      const query = `
        SELECT 
          f.date,
          f."sectorId" as sector_id,
          d."sectorName" as sector_name,
          f."ret1dCapw" as ret_1d_capw,
          f."ret1dEqw" as ret_1d_eqw,
          f."turnoverUsd" as turnover_usd,
          f."flowProxyPct" as flow_proxy_pct,
          f."sampleSize" as sample_size
        FROM fact_crypto_sector_daily f
        LEFT JOIN dim_crypto_sector d ON f."sectorId" = d."sectorId"
        WHERE f.date = $1::date AND f."sampleSize" >= 3
        ORDER BY (0.6 * (f."ret1dCapw" / NULLIF(STDDEV(f."ret1dCapw") OVER(), 0)) + 
                  0.4 * (f."flowProxyPct" / NULLIF(STDDEV(f."flowProxyPct") OVER(), 0))) DESC
        LIMIT $2
      `;
      
      return await this.prisma.$queryRawUnsafe(query, date, limit);
    } catch (error) {
      console.error('获取板块数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取涨跌幅排行榜
   * @param {string} date - 日期
   * @param {number} topN - 前N名
   * @param {number} minMcap - 最小市值
   * @param {number} minVolume - 最小成交量
   * @returns {Object} 包含涨幅和跌幅排行榜
   */
  async getTopGainersLosers(date, topN = 10, minMcap = 50000000, minVolume = 2000000) {
    try {
      // 获取涨幅榜
      const gainersQuery = `
        SELECT 
          symbol,
          "ret1dPct" as ret_1d_pct,
          "volumeUsd" as volume_usd,
          "closeUsd" as close_usd
        FROM fact_crypto_asset_daily 
        WHERE date = $1::date 
          AND "volumeUsd" >= $2
        ORDER BY "ret1dPct" DESC
        LIMIT $3
      `;

      // 获取跌幅榜
      const losersQuery = `
        SELECT 
          symbol,
          "ret1dPct" as ret_1d_pct,
          "volumeUsd" as volume_usd,
          "closeUsd" as close_usd
        FROM fact_crypto_asset_daily 
        WHERE date = $1::date 
          AND "volumeUsd" >= $2
        ORDER BY "ret1dPct" ASC
        LIMIT $3
      `;

      const [gainers, losers] = await Promise.all([
        this.prisma.$queryRawUnsafe(gainersQuery, date, minVolume, topN),
        this.prisma.$queryRawUnsafe(losersQuery, date, minVolume, topN)
      ]);

      return { gainers, losers };
    } catch (error) {
      console.error('获取涨跌幅排行榜失败:', error);
      throw error;
    }
  }

  /**
   * 获取资金流向数据
   * @param {string} date - 日期
   * @returns {Object} 资金流向数据
   */
  async getFundFlowData(date) {
    try {
      // 获取稳定币和交易所净流数据
      const marketQuery = `
        SELECT 
          "stablecoinSupplyTotalUsd" as stablecoin_supply_usd,
          "exNetflowTotalUsd" as ex_netflow_total_usd
        FROM fact_crypto_market_daily 
        WHERE date = $1
      `;

      // 获取合约数据汇总
      const contractQuery = `
        SELECT 
          AVG("fundingAvg") as avg_funding_rate,
          SUM("oiUsd") as total_oi_usd
        FROM fact_crypto_asset_daily 
        WHERE date = $1 AND "oiUsd" IS NOT NULL
      `;

      const [marketData, contractData] = await Promise.all([
        this.prisma.$queryRawUnsafe(marketQuery, date),
        this.prisma.$queryRawUnsafe(contractQuery, date)
      ]);

      return {
        market: marketData[0] || {},
        contracts: contractData[0] || {}
      };
    } catch (error) {
      console.error('获取资金流向数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取AI上下文数据（回退用）
   * @param {string} date - 日期
   * @returns {Object} AI上下文数据
   */
  async getAIContextData(date) {
    try {
      const query = `
        SELECT key_facts_json
        FROM ai_context_daily 
        WHERE date = $1
        ORDER BY date DESC
        LIMIT 1
      `;
      
      const result = await this.prisma.$queryRawUnsafe(query, date);
      return result[0]?.key_facts_json || null;
    } catch (error) {
      console.error('获取AI上下文数据失败:', error);
      return null;
    }
  }

  /**
   * 从Redis获取实时数据
   * @param {string} key - Redis键
   * @returns {Object} 缓存数据
   */
  async getRedisData(key) {
    try {
      if (!this.redis || !this.isConnected) {
        console.warn('Redis连接未就绪，跳过缓存查询');
        return null;
      }

      const data = await this.redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis查询失败:', error);
      return null;
    }
  }

  /**
   * 设置Redis缓存
   * @param {string} key - Redis键
   * @param {Object} data - 要缓存的数据
   * @param {number} ttl - 过期时间（秒）
   */
  async setRedisData(key, data, ttl = 3600) {
    try {
      if (!this.redis || !this.isConnected) {
        console.warn('Redis连接未就绪，跳过缓存设置');
        return;
      }

      await this.redis.setEx(key, ttl, JSON.stringify(data));
    } catch (error) {
      console.error('Redis设置失败:', error);
    }
  }

  /**
   * 检查数据完整性
   * @param {string} date - 日期
   * @returns {Object} 数据完整性检查结果
   */
  async checkDataIntegrity(date) {
    try {
      const checks = {
        marketData: false,
        coreAssets: false,
        sectorData: false,
        technicalIndicators: false
      };

      // 检查市场数据
      const marketData = await this.getMarketOverview(date);
      checks.marketData = !!marketData;

      // 检查核心资产数据
      const coreAssets = await this.getCoreAssetsData(date);
      checks.coreAssets = coreAssets.length > 0;

      // 检查板块数据
      const sectorData = await this.getSectorData(date);
      checks.sectorData = sectorData.length > 0;

      // 检查技术指标数据
      const techQuery = `
        SELECT COUNT(*) as count
        FROM crypto_technical_indicator 
        WHERE DATE(timestamp) = $1::date
      `;
      const techResult = await this.prisma.$queryRawUnsafe(techQuery, date);
      checks.technicalIndicators = parseInt(techResult[0]?.count || 0) > 0;

      return checks;
    } catch (error) {
      console.error('数据完整性检查失败:', error);
      return {
        marketData: false,
        coreAssets: false,
        sectorData: false,
        technicalIndicators: false
      };
    }
  }

  /**
   * 关闭数据库连接
   */
  async disconnect() {
    try {
      if (this.prisma) {
        await this.prisma.$disconnect();
      }
      if (this.redis) {
        await this.redis.disconnect();
      }
      this.isConnected = false;
      console.log('✅ 数据库连接已关闭');
    } catch (error) {
      console.error('❌ 关闭数据库连接失败:', error);
    }
  }
}

export default DatabaseService;