import axios from 'axios';
import Redis from 'ioredis';
import APIScheduler from '../utils/apiScheduler.js';
import dotenv from 'dotenv';

dotenv.config();

class EnhancedDataCollector {
    constructor() {
        this.apiKey = process.env.COINGECKO_API_KEY;
        this.baseURL = 'https://api.coingecko.com/api/v3';
        this.redis = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || 6379,
            db: process.env.REDIS_DB || 1
        });
        this.scheduler = new APIScheduler();
        
        // 配置参数
        this.popularCoins = (process.env.POPULAR_COINS || 'bitcoin,ethereum,binancecoin').split(',');
        this.maxConcurrent = parseInt(process.env.MAX_CONCURRENT_REQUESTS) || 3;
        
        // 请求队列
        this.requestQueue = [];
        this.isProcessing = false;
    }

    /**
     * 安全的API请求方法
     */
    async safeApiRequest(url, options = {}) {
        // 检查是否可以发起请求
        const canRequest = await this.scheduler.canMakeRequest();
        if (!canRequest.allowed) {
            const nextTime = await this.scheduler.getNextAvailableTime();
            const waitTime = nextTime.getTime() - Date.now();
            
            console.log(`⏳ API限制: ${canRequest.reason}, 等待 ${Math.round(waitTime/1000)}秒`);
            
            if (waitTime > 0) {
                await new Promise(resolve => setTimeout(resolve, waitTime));
            }
            
            // 重新检查
            return this.safeApiRequest(url, options);
        }

        try {
            // 记录请求
            await this.scheduler.recordRequest();
            
            // 发起请求
            const response = await axios.get(url, {
                headers: {
                    'x-cg-pro-api-key': this.apiKey,
                    ...options.headers
                },
                timeout: 10000,
                ...options
            });

            // 检查速率限制头
            if (response.headers['x-ratelimit-remaining']) {
                const remaining = parseInt(response.headers['x-ratelimit-remaining']);
                if (remaining < 5) {
                    console.log(`⚠️  API速率限制接近: 剩余 ${remaining} 次`);
                }
            }

            return response.data;
        } catch (error) {
            if (error.response?.status === 429) {
                console.log('🚫 触发速率限制，等待重试...');
                await new Promise(resolve => setTimeout(resolve, 60000)); // 等待1分钟
                return this.safeApiRequest(url, options);
            }
            throw error;
        }
    }

    /**
     * 批量获取币种价格
     */
    async fetchBatchPrices(coinIds, vsCurrency = 'usd') {
        const cacheKey = `prices:batch:${coinIds.join(',')}:${vsCurrency}`;
        
        // 检查缓存
        const cached = await this.redis.get(cacheKey);
        if (cached) {
            console.log('📦 使用缓存的价格数据');
            return JSON.parse(cached);
        }

        try {
            const url = `${this.baseURL}/simple/price`;
            const params = {
                ids: coinIds.join(','),
                vs_currencies: vsCurrency,
                include_24hr_change: true,
                include_24hr_vol: true,
                include_market_cap: true,
                include_last_updated_at: true
            };

            const data = await this.safeApiRequest(url, { params });
            
            // 缓存5分钟
            await this.redis.setex(cacheKey, 300, JSON.stringify(data));
            
            console.log(`💰 获取 ${coinIds.length} 个币种价格数据`);
            return data;
        } catch (error) {
            console.error('❌ 获取价格数据失败:', error.message);
            throw error;
        }
    }

    /**
     * 获取市场概览
     */
    async fetchMarketOverview() {
        const cacheKey = 'market:overview';
        
        // 检查缓存
        const cached = await this.redis.get(cacheKey);
        if (cached) {
            console.log('📦 使用缓存的市场概览');
            return JSON.parse(cached);
        }

        try {
            const url = `${this.baseURL}/global`;
            const data = await this.safeApiRequest(url);
            
            // 缓存30分钟
            await this.redis.setex(cacheKey, 1800, JSON.stringify(data));
            
            console.log('🌍 获取市场概览数据');
            return data;
        } catch (error) {
            console.error('❌ 获取市场概览失败:', error.message);
            throw error;
        }
    }

    /**
     * 获取币种历史数据
     */
    async fetchHistoricalData(coinId, days = 7) {
        const cacheKey = `history:${coinId}:${days}d`;
        
        // 检查缓存
        const cached = await this.redis.get(cacheKey);
        if (cached) {
            console.log(`📦 使用缓存的 ${coinId} 历史数据`);
            return JSON.parse(cached);
        }

        try {
            const url = `${this.baseURL}/coins/${coinId}/market_chart`;
            const params = {
                vs_currency: 'usd',
                days: days,
                interval: days <= 1 ? 'hourly' : 'daily'
            };

            const data = await this.safeApiRequest(url, { params });
            
            // 缓存2小时
            await this.redis.setex(cacheKey, 7200, JSON.stringify(data));
            
            console.log(`📈 获取 ${coinId} ${days}天历史数据`);
            return data;
        } catch (error) {
            console.error(`❌ 获取 ${coinId} 历史数据失败:`, error.message);
            throw error;
        }
    }

    /**
     * 获取热门币种列表
     */
    async fetchTrendingCoins() {
        const cacheKey = 'trending:coins';
        
        // 检查缓存
        const cached = await this.redis.get(cacheKey);
        if (cached) {
            console.log('📦 使用缓存的热门币种');
            return JSON.parse(cached);
        }

        try {
            const url = `${this.baseURL}/search/trending`;
            const data = await this.safeApiRequest(url);
            
            // 缓存1小时
            await this.redis.setex(cacheKey, 3600, JSON.stringify(data));
            
            console.log('🔥 获取热门币种列表');
            return data;
        } catch (error) {
            console.error('❌ 获取热门币种失败:', error.message);
            throw error;
        }
    }

    /**
     * 智能数据收集
     */
    async collectSmartData() {
        console.log('🚀 开始智能数据收集...');
        
        try {
            // 获取使用统计
            const stats = await this.scheduler.getUsageStats();
            console.log('📊 API使用统计:', {
                月度: `${stats.monthly.used}/${stats.monthly.limit}`,
                日度: `${stats.daily.used}/${stats.daily.budget}`,
                剩余: stats.monthly.remaining
            });

            // 1. 优先获取主要币种价格
            const priceData = await this.fetchBatchPrices(this.popularCoins);
            await this.redis.setex('latest:prices', 300, JSON.stringify(priceData));

            // 2. 根据配额情况决定是否获取额外数据
            if (stats.daily.remaining > 50) {
                // 配额充足，获取更多数据
                const marketData = await this.fetchMarketOverview();
                await this.redis.setex('latest:market', 1800, JSON.stringify(marketData));

                if (stats.daily.remaining > 100) {
                    // 配额很充足，获取热门币种
                    const trendingData = await this.fetchTrendingCoins();
                    await this.redis.setex('latest:trending', 3600, JSON.stringify(trendingData));
                }
            }

            // 3. 计算下次收集的智能延迟
            const smartDelay = await this.scheduler.getSmartDelay();
            console.log(`⏰ 下次收集延迟: ${Math.round(smartDelay/1000)}秒`);

            return {
                success: true,
                nextDelay: smartDelay,
                stats: stats
            };

        } catch (error) {
            console.error('❌ 智能数据收集失败:', error.message);
            return {
                success: false,
                error: error.message,
                nextDelay: 60000 // 失败时等待1分钟
            };
        }
    }

    /**
     * 启动定时收集
     */
    async startScheduledCollection() {
        console.log('🎯 启动定时数据收集...');
        
        const collect = async () => {
            const result = await this.collectSmartData();
            
            // 根据结果调整下次执行时间
            const delay = result.nextDelay || 900000; // 默认15分钟
            setTimeout(collect, delay);
        };

        // 立即执行一次
        collect();
    }

    /**
     * 获取收集状态
     */
    async getCollectionStatus() {
        const stats = await this.scheduler.getUsageStats();
        const latestPrices = await this.redis.get('latest:prices');
        const latestMarket = await this.redis.get('latest:market');
        
        return {
            apiUsage: stats,
            lastPriceUpdate: latestPrices ? new Date(JSON.parse(latestPrices).bitcoin?.last_updated_at * 1000) : null,
            lastMarketUpdate: latestMarket ? new Date() : null,
            cacheStatus: {
                prices: !!latestPrices,
                market: !!latestMarket
            }
        };
    }
}

export default EnhancedDataCollector;