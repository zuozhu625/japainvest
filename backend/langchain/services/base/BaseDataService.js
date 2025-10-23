/**
 * 数据服务基类
 * 统一所有数据服务的通用功能：
 * - Prisma Client 管理
 * - Redis Client 管理
 * - 数据缓存机制
 * - 连接池管理
 * - 数据验证
 */

import { PrismaClient } from '../../../stock-data-service/node_modules/@prisma/client/index.js';
import { createClient } from 'redis';

class BaseDataService {
  constructor(options = {}) {
    // Prisma 配置
    this.prisma = null;
    this.prismaOptions = {
      log: options.prismaLog || ['error', 'warn'],
      errorFormat: 'pretty',
      ...options.prismaOptions
    };
    
    // Redis 配置
    this.redis = null;
    this.redisOptions = {
      url: options.redisUrl || process.env.REDIS_URL || 'redis://localhost:6379',
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            return new Error('Redis reconnect attempts exceeded');
          }
          return Math.min(retries * 100, 3000);
        }
      },
      ...options.redisOptions
    };
    
    // 缓存配置
    this.cacheConfig = {
      defaultTTL: options.cacheTTL || 3600, // 默认1小时
      enabled: options.cacheEnabled !== false, // 默认启用
      keyPrefix: options.cacheKeyPrefix || 'data:'
    };
    
    // 连接状态
    this.isConnected = false;
    this.isPrismaConnected = false;
    this.isRedisConnected = false;
  }

  /**
   * 初始化数据库连接
   */
  async initialize() {
    try {
      console.log(`🔧 初始化${this.constructor.name}...`);
      
      // 初始化 Prisma
      await this.initializePrisma();
      
      // 初始化 Redis（可选）
      if (this.cacheConfig.enabled) {
        await this.initializeRedis();
      }
      
      this.isConnected = true;
      console.log(`✅ ${this.constructor.name}初始化完成`);
      
      return true;
    } catch (error) {
      console.error(`❌ ${this.constructor.name}初始化失败:`, error);
      throw error;
    }
  }

  /**
   * 初始化 Prisma Client
   */
  async initializePrisma() {
    try {
      if (this.prisma) {
        return; // 已经初始化
      }
      
      this.prisma = new PrismaClient(this.prismaOptions);
      
      // 测试连接
      await this.prisma.$connect();
      
      this.isPrismaConnected = true;
      console.log('✅ Prisma Client 连接成功');
      
      return this.prisma;
    } catch (error) {
      console.error('❌ Prisma Client 连接失败:', error);
      this.isPrismaConnected = false;
      throw error;
    }
  }

  /**
   * 初始化 Redis Client (使用新版API)
   */
  async initializeRedis() {
    try {
      if (this.redis) {
        return; // 已经初始化
      }
      
      this.redis = createClient(this.redisOptions);
      
      // 错误处理
      this.redis.on('error', (err) => {
        console.error('❌ Redis 连接错误:', err);
        this.isRedisConnected = false;
      });
      
      // 连接成功
      this.redis.on('connect', () => {
        console.log('✅ Redis 连接成功');
        this.isRedisConnected = true;
      });
      
      // 连接
      await this.redis.connect();
      
      return this.redis;
    } catch (error) {
      console.error('❌ Redis 连接失败:', error);
      this.isRedisConnected = false;
      // Redis 失败不抛出错误，只是禁用缓存
      this.cacheConfig.enabled = false;
      console.warn('⚠️ Redis 连接失败，缓存功能已禁用');
    }
  }

  /**
   * 获取缓存数据（如果可用）
   */
  async getCachedData(key, fetcher, ttl = null) {
    if (!this.cacheConfig.enabled || !this.isRedisConnected) {
      // 缓存不可用，直接获取数据
      return await fetcher();
    }
    
    try {
      const cacheKey = this.cacheConfig.keyPrefix + key;
      
      // 尝试从缓存获取
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        console.log(`📦 缓存命中: ${key}`);
        return JSON.parse(cached);
      }
      
      // 缓存未命中，获取数据
      console.log(`🔍 缓存未命中，查询数据: ${key}`);
      const data = await fetcher();
      
      // 缓存数据
      const cacheTTL = ttl || this.cacheConfig.defaultTTL;
      await this.redis.setEx(cacheKey, cacheTTL, JSON.stringify(data));
      
      return data;
    } catch (error) {
      console.error('❌ 缓存操作失败:', error);
      // 缓存失败，直接返回数据
      return await fetcher();
    }
  }

  /**
   * 清除缓存
   */
  async clearCache(pattern = '*') {
    if (!this.isRedisConnected) {
      return;
    }
    
    try {
      const keyPattern = this.cacheConfig.keyPrefix + pattern;
      const keys = await this.redis.keys(keyPattern);
      
      if (keys.length > 0) {
        await this.redis.del(keys);
        console.log(`🗑️  清除缓存: ${keys.length} 条记录`);
      }
    } catch (error) {
      console.error('❌ 清除缓存失败:', error);
    }
  }

  /**
   * 批量查询优化（子类可重写）
   */
  async batchQuery(table, symbols, startDate, endDate, additionalWhere = {}) {
    try {
      const data = await table.findMany({
        where: {
          symbol: { in: symbols },
          asOf: {
            gte: startDate,
            lte: endDate
          },
          ...additionalWhere
        },
        orderBy: {
          asOf: 'asc'
        }
      });
      
      // 按 symbol 分组
      const grouped = {};
      data.forEach(item => {
        if (!grouped[item.symbol]) {
          grouped[item.symbol] = [];
        }
        grouped[item.symbol].push(item);
      });
      
      return grouped;
    } catch (error) {
      console.error('❌ 批量查询失败:', error);
      throw error;
    }
  }

  /**
   * 数据验证
   */
  validateData(data, requiredFields = []) {
    const issues = [];
    
    if (!data || (Array.isArray(data) && data.length === 0)) {
      issues.push('数据为空');
      return { valid: false, issues };
    }
    
    // 如果是数组，检查第一个元素
    const sample = Array.isArray(data) ? data[0] : data;
    
    for (const field of requiredFields) {
      if (sample[field] === null || sample[field] === undefined) {
        issues.push(`缺少字段: ${field}`);
      }
    }
    
    return {
      valid: issues.length === 0,
      issues,
      recordCount: Array.isArray(data) ? data.length : 1
    };
  }

  /**
   * 检查连接状态
   */
  isConnectionActive() {
    return this.isConnected && this.isPrismaConnected;
  }

  /**
   * 断开连接
   */
  async disconnect() {
    try {
      if (this.prisma) {
        await this.prisma.$disconnect();
        this.isPrismaConnected = false;
        console.log('✅ Prisma Client 断开连接');
      }
      
      if (this.redis && this.isRedisConnected) {
        await this.redis.quit();
        this.isRedisConnected = false;
        console.log('✅ Redis Client 断开连接');
      }
      
      this.isConnected = false;
    } catch (error) {
      console.error('❌ 断开连接失败:', error);
      throw error;
    }
  }

  /**
   * 获取服务状态
   */
  getStatus() {
    return {
      name: this.constructor.name,
      version: '2.0.0',
      connections: {
        prisma: this.isPrismaConnected ? 'connected' : 'disconnected',
        redis: this.isRedisConnected ? 'connected' : 'disconnected'
      },
      cache: {
        enabled: this.cacheConfig.enabled,
        defaultTTL: this.cacheConfig.defaultTTL
      }
    };
  }

  /**
   * 健康检查
   */
  async healthCheck() {
    try {
      // 检查 Prisma 连接
      if (this.isPrismaConnected) {
        await this.prisma.$queryRaw`SELECT 1`;
      }
      
      // 检查 Redis 连接
      if (this.isRedisConnected) {
        await this.redis.ping();
      }
      
      return {
        status: 'healthy',
        prisma: this.isPrismaConnected ? 'healthy' : 'disconnected',
        redis: this.isRedisConnected ? 'healthy' : 'disconnected'
      };
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        prisma: 'error',
        redis: 'error'
      };
    }
  }
}

export default BaseDataService;

