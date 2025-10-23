/**
 * Redis缓存服务 - 美股数据专用
 * 功能: 市场概览缓存、榜单缓存、实时数据缓存
 */

import Redis from 'ioredis';
import logger from '../logger.js';

class RedisCache {
  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD || '',
      keyPrefix: process.env.REDIS_KEY_PREFIX || 'us_stock:',
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
      lazyConnect: true
    });

    this.redis.on('connect', () => {
      logger.info('📡 Redis连接成功');
    });

    this.redis.on('error', (error) => {
      logger.error('❌ Redis连接错误:', error);
    });

    // 缓存键名配置
    this.keys = {
      // 市场总览
      MARKET_OVERVIEW: 'overview:now',
      INDEX_DATA: 'index:{code}:now',
      ETF_DATA: 'etf:{ticker}:now',
      
      // 板块数据
      SECTOR_TOP_RETURN: 'sector:top:return_24h_capw',
      SECTOR_TOP_FLOW: 'sector:top:flow_proxy',
      SECTOR_DATA: 'sector:{id}:now',
      
      // 个股数据
      STOCK_HOT: 'stocks:hot:now',
      STOCK_GAINERS: 'stocks:top:gainers_24h',
      STOCK_LOSERS: 'stocks:top:losers_24h',
      STOCK_SNAPSHOT: 'stock:{symbol}:snapshot',
      STOCK_KLINE_LAST: 'kline:last:{symbol}:{interval}',
      
      // 技术指标
      STOCK_TECHNICALS: 'stock:{symbol}:technicals:{interval}',
      
      // 榜单数据
      RANKINGS: 'rankings:{type}:{timeframe}',
      
      // 健康状态
      HEALTH_STATUS: 'health:status'
    };

    // 默认TTL配置 (秒)
    this.ttl = {
      MARKET_DATA: 600,      // 10分钟
      STOCK_SNAPSHOT: 300,   // 5分钟
      KLINE_DATA: 300,       // 5分钟
      RANKINGS: 600,         // 10分钟
      TECHNICALS: 900,       // 15分钟
      HEALTH: 60             // 1分钟
    };
  }

  /**
   * 生成缓存键
   */
  getKey(template, params = {}) {
    let key = template;
    Object.entries(params).forEach(([param, value]) => {
      key = key.replace(`{${param}}`, value);
    });
    return key;
  }

  /**
   * 缓存市场总览数据
   */
  async cacheMarketOverview(data) {
    try {
      const key = this.keys.MARKET_OVERVIEW;
      const cacheData = {
        ...data,
        lastUpdate: new Date().toISOString(),
        stale: false
      };
      
      await this.redis.setex(key, this.ttl.MARKET_DATA, JSON.stringify(cacheData));
      logger.info(`💾 缓存市场总览数据: ${key}`);
      
    } catch (error) {
      logger.error('❌ 缓存市场总览数据失败:', error);
    }
  }

  /**
   * 获取市场总览数据
   */
  async getMarketOverview() {
    try {
      const key = this.keys.MARKET_OVERVIEW;
      const cached = await this.redis.get(key);
      
      if (cached) {
        const data = JSON.parse(cached);
        
        // 检查数据是否过期
        const age = Date.now() - new Date(data.lastUpdate).getTime();
        const ageMinutes = Math.floor(age / 60000);
        
        if (ageMinutes > 20) {
          data.stale = true;
          data.ageMinutes = ageMinutes;
        }
        
        return data;
      }
      
      return null;
      
    } catch (error) {
      logger.error('❌ 获取市场总览缓存失败:', error);
      return null;
    }
  }

  /**
   * 缓存个股快照数据
   */
  async cacheStockSnapshot(symbol, data) {
    try {
      const key = this.getKey(this.keys.STOCK_SNAPSHOT, { symbol });
      const cacheData = {
        ...data,
        symbol,
        lastUpdate: new Date().toISOString()
      };
      
      await this.redis.setex(key, this.ttl.STOCK_SNAPSHOT, JSON.stringify(cacheData));
      
    } catch (error) {
      logger.error(`❌ 缓存个股快照失败 [${symbol}]:`, error);
    }
  }

  /**
   * 批量缓存个股快照
   */
  async batchCacheStockSnapshots(stocksData) {
    try {
      const pipeline = this.redis.pipeline();
      
      stocksData.forEach(stock => {
        const key = this.getKey(this.keys.STOCK_SNAPSHOT, { symbol: stock.symbol });
        const cacheData = {
          ...stock,
          lastUpdate: new Date().toISOString()
        };
        
        pipeline.setex(key, this.ttl.STOCK_SNAPSHOT, JSON.stringify(cacheData));
      });
      
      await pipeline.exec();
      logger.info(`💾 批量缓存个股快照: ${stocksData.length} 只`);
      
    } catch (error) {
      logger.error('❌ 批量缓存个股快照失败:', error);
    }
  }

  /**
   * 缓存榜单数据
   */
  async cacheRankings(type, timeframe, data) {
    try {
      const key = this.getKey(this.keys.RANKINGS, { type, timeframe });
      const cacheData = {
        type,
        timeframe,
        data,
        count: data.length,
        lastUpdate: new Date().toISOString()
      };
      
      await this.redis.setex(key, this.ttl.RANKINGS, JSON.stringify(cacheData));
      logger.info(`💾 缓存榜单数据: ${type}_${timeframe} (${data.length}条)`);
      
    } catch (error) {
      logger.error(`❌ 缓存榜单数据失败 [${type}_${timeframe}]:`, error);
    }
  }

  /**
   * 获取榜单数据
   */
  async getRankings(type, timeframe) {
    try {
      const key = this.getKey(this.keys.RANKINGS, { type, timeframe });
      const cached = await this.redis.get(key);
      
      return cached ? JSON.parse(cached) : null;
      
    } catch (error) {
      logger.error(`❌ 获取榜单缓存失败 [${type}_${timeframe}]:`, error);
      return null;
    }
  }

  /**
   * 缓存热门股票榜单
   */
  async cacheHotStocks(stocks) {
    try {
      const key = this.keys.STOCK_HOT;
      const cacheData = {
        stocks: stocks.slice(0, 50), // 只缓存前50只
        count: stocks.length,
        lastUpdate: new Date().toISOString()
      };
      
      await this.redis.setex(key, this.ttl.RANKINGS, JSON.stringify(cacheData));
      logger.info(`💾 缓存热门股票榜单: ${stocks.length} 只`);
      
    } catch (error) {
      logger.error('❌ 缓存热门股票榜单失败:', error);
    }
  }

  /**
   * 获取热门股票榜单
   */
  async getHotStocks() {
    try {
      const key = this.keys.STOCK_HOT;
      const cached = await this.redis.get(key);
      
      return cached ? JSON.parse(cached) : null;
      
    } catch (error) {
      logger.error('❌ 获取热门股票缓存失败:', error);
      return null;
    }
  }

  /**
   * 缓存涨跌幅榜单
   */
  async cacheGainersLosers(gainers, losers) {
    try {
      const pipeline = this.redis.pipeline();
      
      // 涨幅榜
      const gainersData = {
        stocks: gainers.slice(0, 20),
        count: gainers.length,
        lastUpdate: new Date().toISOString()
      };
      pipeline.setex(this.keys.STOCK_GAINERS, this.ttl.RANKINGS, JSON.stringify(gainersData));
      
      // 跌幅榜
      const losersData = {
        stocks: losers.slice(0, 20),
        count: losers.length,
        lastUpdate: new Date().toISOString()
      };
      pipeline.setex(this.keys.STOCK_LOSERS, this.ttl.RANKINGS, JSON.stringify(losersData));
      
      await pipeline.exec();
      logger.info(`💾 缓存涨跌幅榜单: 涨${gainers.length}只, 跌${losers.length}只`);
      
    } catch (error) {
      logger.error('❌ 缓存涨跌幅榜单失败:', error);
    }
  }

  /**
   * 获取涨跌幅榜单
   */
  async getGainersLosers() {
    try {
      const pipeline = this.redis.pipeline();
      pipeline.get(this.keys.STOCK_GAINERS);
      pipeline.get(this.keys.STOCK_LOSERS);
      
      const results = await pipeline.exec();
      
      return {
        gainers: results[0][1] ? JSON.parse(results[0][1]) : null,
        losers: results[1][1] ? JSON.parse(results[1][1]) : null
      };
      
    } catch (error) {
      logger.error('❌ 获取涨跌幅榜单缓存失败:', error);
      return { gainers: null, losers: null };
    }
  }

  /**
   * 缓存板块数据
   */
  async cacheSectorData(sectors) {
    try {
      const pipeline = this.redis.pipeline();
      
      // 按收益率排序的板块榜单
      const sectorsByReturn = [...sectors].sort((a, b) => 
        (b.sectorReturnCapw24h || 0) - (a.sectorReturnCapw24h || 0)
      );
      
      // 按资金流排序的板块榜单
      const sectorsByFlow = [...sectors].sort((a, b) => 
        (b.sectorFlowProxyPct20m || 0) - (a.sectorFlowProxyPct20m || 0)
      );
      
      // 缓存收益率榜单
      const returnRankingData = {
        sectors: sectorsByReturn.slice(0, 11), // 11个板块
        lastUpdate: new Date().toISOString()
      };
      pipeline.setex(this.keys.SECTOR_TOP_RETURN, this.ttl.RANKINGS, JSON.stringify(returnRankingData));
      
      // 缓存资金流榜单
      const flowRankingData = {
        sectors: sectorsByFlow.slice(0, 11),
        lastUpdate: new Date().toISOString()
      };
      pipeline.setex(this.keys.SECTOR_TOP_FLOW, this.ttl.RANKINGS, JSON.stringify(flowRankingData));
      
      // 缓存各个板块的详细数据
      sectors.forEach(sector => {
        const key = this.getKey(this.keys.SECTOR_DATA, { id: sector.sectorId });
        const sectorData = {
          ...sector,
          lastUpdate: new Date().toISOString()
        };
        pipeline.setex(key, this.ttl.MARKET_DATA, JSON.stringify(sectorData));
      });
      
      await pipeline.exec();
      logger.info(`💾 缓存板块数据: ${sectors.length} 个板块`);
      
    } catch (error) {
      logger.error('❌ 缓存板块数据失败:', error);
    }
  }

  /**
   * 获取板块榜单
   */
  async getSectorRankings() {
    try {
      const pipeline = this.redis.pipeline();
      pipeline.get(this.keys.SECTOR_TOP_RETURN);
      pipeline.get(this.keys.SECTOR_TOP_FLOW);
      
      const results = await pipeline.exec();
      
      return {
        topReturn: results[0][1] ? JSON.parse(results[0][1]) : null,
        topFlow: results[1][1] ? JSON.parse(results[1][1]) : null
      };
      
    } catch (error) {
      logger.error('❌ 获取板块榜单缓存失败:', error);
      return { topReturn: null, topFlow: null };
    }
  }

  /**
   * 缓存最新K线数据
   */
  async cacheLatestKline(symbol, interval, klineData) {
    try {
      const key = this.getKey(this.keys.STOCK_KLINE_LAST, { symbol, interval });
      const cacheData = {
        symbol,
        interval,
        ...klineData,
        lastUpdate: new Date().toISOString()
      };
      
      await this.redis.setex(key, this.ttl.KLINE_DATA, JSON.stringify(cacheData));
      
    } catch (error) {
      logger.error(`❌ 缓存K线数据失败 [${symbol}_${interval}]:`, error);
    }
  }

  /**
   * 获取最新K线数据
   */
  async getLatestKline(symbol, interval) {
    try {
      const key = this.getKey(this.keys.STOCK_KLINE_LAST, { symbol, interval });
      const cached = await this.redis.get(key);
      
      return cached ? JSON.parse(cached) : null;
      
    } catch (error) {
      logger.error(`❌ 获取K线缓存失败 [${symbol}_${interval}]:`, error);
      return null;
    }
  }

  /**
   * 缓存健康状态
   */
  async cacheHealthStatus(status) {
    try {
      const key = this.keys.HEALTH_STATUS;
      const cacheData = {
        ...status,
        timestamp: new Date().toISOString()
      };
      
      await this.redis.setex(key, this.ttl.HEALTH, JSON.stringify(cacheData));
      
    } catch (error) {
      logger.error('❌ 缓存健康状态失败:', error);
    }
  }

  /**
   * 获取健康状态
   */
  async getHealthStatus() {
    try {
      const key = this.keys.HEALTH_STATUS;
      const cached = await this.redis.get(key);
      
      return cached ? JSON.parse(cached) : null;
      
    } catch (error) {
      logger.error('❌ 获取健康状态缓存失败:', error);
      return null;
    }
  }

  /**
   * 清除指定模式的缓存
   */
  async clearCache(pattern) {
    try {
      const keys = await this.redis.keys(`*${pattern}*`);
      if (keys.length > 0) {
        await this.redis.del(...keys);
        logger.info(`🗑️ 清除缓存: ${keys.length} 个键 (模式: ${pattern})`);
      }
    } catch (error) {
      logger.error(`❌ 清除缓存失败 [${pattern}]:`, error);
    }
  }

  /**
   * 获取缓存统计信息
   */
  async getCacheStats() {
    try {
      const info = await this.redis.info('memory');
      const keyspace = await this.redis.info('keyspace');
      
      // 获取各类型键的数量
      const patterns = [
        'overview:*',
        'stock:*',
        'sector:*',
        'rankings:*',
        'kline:*'
      ];
      
      const counts = {};
      for (const pattern of patterns) {
        const keys = await this.redis.keys(`*${pattern}`);
        counts[pattern] = keys.length;
      }
      
      return {
        memory: info,
        keyspace,
        keyCounts: counts,
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      logger.error('❌ 获取缓存统计失败:', error);
      return null;
    }
  }

  /**
   * 关闭Redis连接
   */
  async disconnect() {
    try {
      await this.redis.quit();
      logger.info('📡 Redis连接已关闭');
    } catch (error) {
      logger.error('❌ Redis关闭失败:', error);
    }
  }
}

export default RedisCache;
