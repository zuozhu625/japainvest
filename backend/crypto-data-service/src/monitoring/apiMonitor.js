import APIScheduler from '../utils/apiScheduler.js';
import Redis from 'ioredis';
import fs from 'fs/promises';
import path from 'path';

class APIMonitor {
    constructor() {
        this.scheduler = new APIScheduler();
        this.redis = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || 6379,
            db: process.env.REDIS_DB || 1
        });
        
        // 告警阈值
        this.thresholds = {
            dailyWarning: 0.8,      // 日配额80%告警
            dailyCritical: 0.95,    // 日配额95%严重告警
            monthlyWarning: 0.85,   // 月配额85%告警
            monthlyCritical: 0.95,  // 月配额95%严重告警
            rateWarning: 0.8        // 速率限制80%告警
        };
        
        // 告警历史
        this.alertHistory = [];
        this.logFile = '/root/crypto-data-service/logs/api-monitor.log';
    }

    /**
     * 获取详细的使用统计
     */
    async getDetailedStats() {
        const stats = await this.scheduler.getUsageStats();
        const now = new Date();
        
        // 计算使用率
        const dailyUsageRate = stats.daily.used / stats.daily.budget;
        const monthlyUsageRate = stats.monthly.used / stats.monthly.limit;
        
        // 预估剩余时间内的使用量
        const hoursLeftToday = 24 - now.getHours();
        const daysLeftThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
        
        return {
            ...stats,
            usage_rates: {
                daily: dailyUsageRate,
                monthly: monthlyUsageRate
            },
            projections: {
                daily_projected: Math.round(stats.daily.used + (stats.daily.used / (24 - hoursLeftToday)) * hoursLeftToday),
                monthly_projected: Math.round(stats.monthly.used + (stats.monthly.used / (30 - daysLeftThisMonth)) * daysLeftThisMonth)
            },
            time_remaining: {
                hours_today: hoursLeftToday,
                days_this_month: daysLeftThisMonth
            }
        };
    }

    /**
     * 检查告警条件
     */
    async checkAlerts() {
        const stats = await this.getDetailedStats();
        const alerts = [];
        
        // 日配额告警
        if (stats.usage_rates.daily >= this.thresholds.dailyCritical) {
            alerts.push({
                level: 'CRITICAL',
                type: 'daily_quota',
                message: `日配额使用率达到 ${(stats.usage_rates.daily * 100).toFixed(1)}%`,
                current: stats.daily.used,
                limit: stats.daily.budget,
                remaining: stats.daily.remaining
            });
        } else if (stats.usage_rates.daily >= this.thresholds.dailyWarning) {
            alerts.push({
                level: 'WARNING',
                type: 'daily_quota',
                message: `日配额使用率达到 ${(stats.usage_rates.daily * 100).toFixed(1)}%`,
                current: stats.daily.used,
                limit: stats.daily.budget,
                remaining: stats.daily.remaining
            });
        }
        
        // 月配额告警
        if (stats.usage_rates.monthly >= this.thresholds.monthlyCritical) {
            alerts.push({
                level: 'CRITICAL',
                type: 'monthly_quota',
                message: `月配额使用率达到 ${(stats.usage_rates.monthly * 100).toFixed(1)}%`,
                current: stats.monthly.used,
                limit: stats.monthly.limit,
                remaining: stats.monthly.remaining
            });
        } else if (stats.usage_rates.monthly >= this.thresholds.monthlyWarning) {
            alerts.push({
                level: 'WARNING',
                type: 'monthly_quota',
                message: `月配额使用率达到 ${(stats.usage_rates.monthly * 100).toFixed(1)}%`,
                current: stats.monthly.used,
                limit: stats.monthly.limit,
                remaining: stats.monthly.remaining
            });
        }
        
        // 预测告警
        if (stats.projections.daily_projected > stats.daily.budget) {
            alerts.push({
                level: 'WARNING',
                type: 'daily_projection',
                message: `预计今日将超出日配额，预测使用量: ${stats.projections.daily_projected}`,
                projected: stats.projections.daily_projected,
                budget: stats.daily.budget
            });
        }
        
        return alerts;
    }

    /**
     * 记录告警
     */
    async logAlert(alert) {
        const timestamp = new Date().toISOString();
        const logEntry = {
            timestamp,
            ...alert
        };
        
        // 添加到历史记录
        this.alertHistory.push(logEntry);
        
        // 保持最近100条记录
        if (this.alertHistory.length > 100) {
            this.alertHistory = this.alertHistory.slice(-100);
        }
        
        // 写入日志文件
        try {
            await fs.mkdir(path.dirname(this.logFile), { recursive: true });
            const logLine = `${timestamp} [${alert.level}] ${alert.type}: ${alert.message}\n`;
            await fs.appendFile(this.logFile, logLine);
        } catch (error) {
            console.error('写入日志失败:', error.message);
        }
        
        // 存储到Redis
        await this.redis.lpush('api:alerts', JSON.stringify(logEntry));
        await this.redis.ltrim('api:alerts', 0, 99); // 保持最近100条
    }

    /**
     * 生成监控报告
     */
    async generateReport() {
        const stats = await this.getDetailedStats();
        const alerts = await this.checkAlerts();
        
        // 记录新告警
        for (const alert of alerts) {
            await this.logAlert(alert);
        }
        
        const report = {
            timestamp: new Date().toISOString(),
            api_usage: {
                monthly: {
                    used: stats.monthly.used,
                    limit: stats.monthly.limit,
                    remaining: stats.monthly.remaining,
                    usage_rate: `${(stats.usage_rates.monthly * 100).toFixed(1)}%`
                },
                daily: {
                    used: stats.daily.used,
                    budget: stats.daily.budget,
                    remaining: stats.daily.remaining,
                    usage_rate: `${(stats.usage_rates.daily * 100).toFixed(1)}%`
                },
                rate_limit: `${stats.rateLimit} 次/分钟`
            },
            projections: {
                daily_projected: stats.projections.daily_projected,
                monthly_projected: stats.projections.monthly_projected,
                will_exceed_daily: stats.projections.daily_projected > stats.daily.budget,
                will_exceed_monthly: stats.projections.monthly_projected > stats.monthly.limit
            },
            alerts: alerts,
            recommendations: this.generateRecommendations(stats, alerts)
        };
        
        return report;
    }

    /**
     * 生成建议
     */
    generateRecommendations(stats, alerts) {
        const recommendations = [];
        
        // 基于使用率的建议
        if (stats.usage_rates.daily > 0.8) {
            recommendations.push('建议降低数据抓取频率或启用低频模式');
        }
        
        if (stats.usage_rates.monthly > 0.9) {
            recommendations.push('月配额即将耗尽，建议暂停非关键数据抓取');
        }
        
        if (stats.projections.daily_projected > stats.daily.budget) {
            recommendations.push('预计今日将超出配额，建议立即调整抓取策略');
        }
        
        // 基于剩余配额的建议
        if (stats.daily.remaining < 50) {
            recommendations.push('日配额不足，建议仅抓取核心数据');
        } else if (stats.daily.remaining > 200) {
            recommendations.push('配额充足，可以启用高频抓取模式');
        }
        
        return recommendations;
    }

    /**
     * 启动监控
     */
    async startMonitoring(intervalMinutes = 5) {
        console.log(`🔍 启动API使用量监控，检查间隔: ${intervalMinutes}分钟`);
        
        const monitor = async () => {
            try {
                const report = await this.generateReport();
                
                // 输出监控信息
                console.log(`\n📊 API监控报告 - ${new Date().toLocaleString()}`);
                console.log(`月度使用: ${report.api_usage.monthly.used}/${report.api_usage.monthly.limit} (${report.api_usage.monthly.usage_rate})`);
                console.log(`日度使用: ${report.api_usage.daily.used}/${report.api_usage.daily.budget} (${report.api_usage.daily.usage_rate})`);
                
                // 显示告警
                if (report.alerts.length > 0) {
                    console.log('\n🚨 告警信息:');
                    report.alerts.forEach(alert => {
                        const icon = alert.level === 'CRITICAL' ? '🔴' : '🟡';
                        console.log(`${icon} ${alert.message}`);
                    });
                }
                
                // 显示建议
                if (report.recommendations.length > 0) {
                    console.log('\n💡 建议:');
                    report.recommendations.forEach(rec => {
                        console.log(`- ${rec}`);
                    });
                }
                
                // 存储报告到Redis
                await this.redis.setex('api:latest_report', 3600, JSON.stringify(report));
                
            } catch (error) {
                console.error('❌ 监控检查失败:', error.message);
            }
        };
        
        // 立即执行一次
        await monitor();
        
        // 设置定时执行
        setInterval(monitor, intervalMinutes * 60 * 1000);
    }

    /**
     * 获取告警历史
     */
    async getAlertHistory(limit = 20) {
        const alerts = await this.redis.lrange('api:alerts', 0, limit - 1);
        return alerts.map(alert => JSON.parse(alert));
    }

    /**
     * 清除告警历史
     */
    async clearAlertHistory() {
        await this.redis.del('api:alerts');
        this.alertHistory = [];
        console.log('✅ 告警历史已清除');
    }
}

export default APIMonitor;