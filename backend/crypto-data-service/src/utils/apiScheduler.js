import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

class APIScheduler {
    constructor() {
        this.redis = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || 6379,
            db: process.env.REDIS_DB || 1
        });
        
        // API限制配置
        this.monthlyLimit = parseInt(process.env.COINGECKO_MONTHLY_LIMIT) || 10000;
        this.rateLimit = parseInt(process.env.COINGECKO_RATE_LIMIT_PER_MINUTE) || 30;
        this.dailyBudget = parseInt(process.env.COINGECKO_DAILY_BUDGET) || 300;
        
        // Redis键名
        this.keys = {
            monthlyCount: 'api:coingecko:monthly_count',
            dailyCount: 'api:coingecko:daily_count',
            minuteCount: 'api:coingecko:minute_count',
            lastReset: 'api:coingecko:last_reset'
        };
    }

    /**
     * 检查是否可以发起API请求
     */
    async canMakeRequest() {
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${now.getMonth() + 1}`;
        const currentDay = now.toISOString().split('T')[0];
        const currentMinute = `${currentDay}-${now.getHours()}-${now.getMinutes()}`;

        // 检查月度限制
        const monthlyCount = await this.redis.get(`${this.keys.monthlyCount}:${currentMonth}`) || 0;
        if (parseInt(monthlyCount) >= this.monthlyLimit) {
            return { allowed: false, reason: 'monthly_limit_exceeded', remaining: 0 };
        }

        // 检查日度预算
        const dailyCount = await this.redis.get(`${this.keys.dailyCount}:${currentDay}`) || 0;
        if (parseInt(dailyCount) >= this.dailyBudget) {
            return { allowed: false, reason: 'daily_budget_exceeded', remaining: this.dailyBudget - parseInt(dailyCount) };
        }

        // 检查分钟级速率限制
        const minuteCount = await this.redis.get(`${this.keys.minuteCount}:${currentMinute}`) || 0;
        if (parseInt(minuteCount) >= this.rateLimit) {
            return { allowed: false, reason: 'rate_limit_exceeded', remaining: this.rateLimit - parseInt(minuteCount) };
        }

        return { 
            allowed: true, 
            remaining: {
                monthly: this.monthlyLimit - parseInt(monthlyCount),
                daily: this.dailyBudget - parseInt(dailyCount),
                minute: this.rateLimit - parseInt(minuteCount)
            }
        };
    }

    /**
     * 记录API请求
     */
    async recordRequest() {
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${now.getMonth() + 1}`;
        const currentDay = now.toISOString().split('T')[0];
        const currentMinute = `${currentDay}-${now.getHours()}-${now.getMinutes()}`;

        // 增加计数器
        await Promise.all([
            this.redis.incr(`${this.keys.monthlyCount}:${currentMonth}`),
            this.redis.incr(`${this.keys.dailyCount}:${currentDay}`),
            this.redis.incr(`${this.keys.minuteCount}:${currentMinute}`)
        ]);

        // 设置过期时间
        await Promise.all([
            this.redis.expire(`${this.keys.monthlyCount}:${currentMonth}`, 32 * 24 * 3600), // 32天
            this.redis.expire(`${this.keys.dailyCount}:${currentDay}`, 25 * 3600), // 25小时
            this.redis.expire(`${this.keys.minuteCount}:${currentMinute}`, 120) // 2分钟
        ]);
    }

    /**
     * 获取使用统计
     */
    async getUsageStats() {
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${now.getMonth() + 1}`;
        const currentDay = now.toISOString().split('T')[0];

        const monthlyCount = await this.redis.get(`${this.keys.monthlyCount}:${currentMonth}`) || 0;
        const dailyCount = await this.redis.get(`${this.keys.dailyCount}:${currentDay}`) || 0;

        return {
            monthly: {
                used: parseInt(monthlyCount),
                limit: this.monthlyLimit,
                remaining: this.monthlyLimit - parseInt(monthlyCount)
            },
            daily: {
                used: parseInt(dailyCount),
                budget: this.dailyBudget,
                remaining: this.dailyBudget - parseInt(dailyCount)
            },
            rateLimit: this.rateLimit
        };
    }

    /**
     * 计算下次可请求时间
     */
    async getNextAvailableTime() {
        const check = await this.canMakeRequest();
        if (check.allowed) {
            return new Date();
        }

        const now = new Date();
        switch (check.reason) {
            case 'rate_limit_exceeded':
                // 等到下一分钟
                const nextMinute = new Date(now);
                nextMinute.setMinutes(nextMinute.getMinutes() + 1);
                nextMinute.setSeconds(0);
                nextMinute.setMilliseconds(0);
                return nextMinute;
            
            case 'daily_budget_exceeded':
                // 等到明天
                const tomorrow = new Date(now);
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(0, 0, 0, 0);
                return tomorrow;
            
            case 'monthly_limit_exceeded':
                // 等到下个月
                const nextMonth = new Date(now);
                nextMonth.setMonth(nextMonth.getMonth() + 1);
                nextMonth.setDate(1);
                nextMonth.setHours(0, 0, 0, 0);
                return nextMonth;
            
            default:
                return new Date(now.getTime() + 60000); // 默认等1分钟
        }
    }

    /**
     * 智能延迟：根据剩余配额动态调整请求间隔
     */
    async getSmartDelay() {
        const stats = await this.getUsageStats();
        const now = new Date();
        const hoursLeftToday = 24 - now.getHours();
        
        // 如果日度剩余配额充足，使用较短间隔
        if (stats.daily.remaining > hoursLeftToday * 2) {
            return 2000; // 2秒
        }
        
        // 如果配额紧张，计算合理间隔
        const recommendedInterval = Math.max(
            (hoursLeftToday * 3600 * 1000) / stats.daily.remaining,
            3000 // 最少3秒
        );
        
        return Math.min(recommendedInterval, 300000); // 最多5分钟
    }
}

export default APIScheduler;