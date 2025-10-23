/**
 * 中国A股市场综合服务
 * 集成数据库访问和分析功能，专门为A股市场每日行情分析智能体设计
 */

import Redis from 'ioredis';

class CNStockService {
    constructor(config) {
        // 数据库连接
        this.prisma = null;
        this.redis = null;
        this.isConnected = false;
        
        // 分析配置
        this.config = config || {
            coreStocks: ["000001.SZ", "000002.SZ", "600036.SH", "600519.SH", "000858.SZ", "002415.SZ", "300059.SZ"],
            focusSectors: 10,
            topNGainers: 10,
            topNLosers: 10,
            minMcapCny: 10000000000,
            minTurnoverCny: 100000000,
            outputLanguage: 'ja',
            dateFormat: 'YYYY年M月D日（ddd）CST',
            fundFlowLabel: '资金流口径＝北向资金净流数据，无则使用成交量偏离度代理'
        };
    }

    // ==================== 数据库连接管理 ====================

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
            const { PrismaClient: StockDataPrismaClient } = await import('../../stock-data-service/node_modules/@prisma/client/index.js');
            
            this.prisma = new StockDataPrismaClient({
                log: ['error', 'warn'],
                errorFormat: 'pretty',
            });

            await this.prisma.$connect();
            console.log('✅ 中国A股数据库连接成功');

            // 初始化 Redis 客户端
            this.redis = new Redis({
                host: process.env.REDIS_HOST || 'localhost',
                port: process.env.REDIS_PORT || 6379,
                password: process.env.REDIS_PASSWORD || undefined,
                db: process.env.REDIS_DB || 0,
                lazyConnect: true
            });

            this.redis.on('error', (err) => {
                console.error('❌ Redis 连接错误:', err);
            });

            await this.redis.connect();
            this.isConnected = true;

            return true;
        } catch (error) {
            console.error('❌ 数据库连接失败:', error);
            this.isConnected = false;
            throw error;
        }
    }

    /**
     * 关闭连接
     */
    async disconnect() {
        try {
            if (this.prisma) {
                await this.prisma.$disconnect();
            }
            if (this.redis) {
                await this.redis.quit();
            }
            this.isConnected = false;
            console.log('✅ 中国A股数据库连接已关闭');
        } catch (error) {
            console.error('❌ 关闭连接时出错:', error);
        }
    }

    // ==================== 数据查询方法 ====================

    /**
     * 获取中国指数日度数据
     */
    async getCnIndexDaily(date = null) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const data = await this.prisma.factCnMarketOverview.findMany({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    indexCode: {
                        in: ['000001', '000300', '000905', '399006'] // 上证综指、沪深300、中证500、创业板指
                    }
                },
                include: {
                    index: true
                }
            });
            
            const result = {
                date: targetDate,
                sse_comp: null,
                csi300: null,
                csi500: null,
                chi_next: null,
                total_turnover_cny: null,
                advancers: null,
                decliners: null,
                new_high_52w: null,
                new_low_52w: null
            };
            
            data.forEach(item => {
                if (item.indexCode === '000001') {
                    result.sse_comp = item.indexValue;
                    result.total_turnover_cny = item.totalTurnoverCny;
                    result.advancers = item.advancers;
                    result.decliners = item.decliners;
                    result.new_high_52w = item.newHigh52w;
                    result.new_low_52w = item.newLow52w;
                } else if (item.indexCode === '000300') {
                    result.csi300 = item.indexValue;
                } else if (item.indexCode === '000905') {
                    result.csi500 = item.indexValue;
                } else if (item.indexCode === '399006') {
                    result.chi_next = item.indexValue;
                }
            });
            
            return result;
        } catch (error) {
            console.error('获取中国指数日度数据失败:', error);
            return null;
        }
    }

    /**
     * 获取申万板块日度数据
     */
    async getShenWanSectorDaily(date = null, limit = 10) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const data = await this.prisma.factCnMarketOverview.findMany({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    sectorId: {
                        not: null
                    }
                },
                include: {
                    sector: true
                },
                orderBy: {
                    sectorRetCapw: 'desc'
                },
                take: limit
            });
            
            return data.map(item => ({
                date: targetDate,
                sector_id: item.sectorId,
                sector_name: item.sector?.sectorName || item.sectorId,
                ret_1d_capw: item.sectorRetCapw,
                ret_1d_eqw: item.sectorRetEqw,
                turnover_cny: item.sectorTurnoverCny,
                flow_proxy_pct: item.sectorFlowProxy,
                sample_size: item.sectorSampleSize
            }));
        } catch (error) {
            console.error('获取申万板块日度数据失败:', error);
            return [];
        }
    }

    /**
     * 获取A股个股日度数据
     */
    async getCnSymbolDaily(date = null, limit = 100) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const data = await this.prisma.factCnStockDaily.findMany({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    mcapCny: {
                        gte: this.config.minMcapCny
                    }
                },
                include: {
                    stock: true
                },
                orderBy: {
                    mcapCny: 'desc'
                },
                take: limit
            });
            
            return data.map(item => ({
                date: targetDate,
                ticker: item.symbol,
                name: item.stock?.name || item.symbol,
                sector_id: item.stock?.sectorId,
                close_cny: item.closeCny,
                ret_1d_pct: item.ret1dPct,
                turnover_cny: item.turnoverCny,
                mcap_cny: item.mcapCny,
                rv20: item.rv20
            }));
        } catch (error) {
            console.error('获取A股个股日度数据失败:', error);
            return [];
        }
    }

    /**
     * 获取涨跌幅榜单
     */
    async getTopGainersLosers(date = null, limit = 10) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const gainers = await this.prisma.factCnStockDaily.findMany({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    turnoverCny: {
                        gte: 10000000
                    }
                },
                include: {
                    stock: true
                },
                orderBy: [
                    { ret1dPct: 'desc' }
                ],
                take: limit
            });

            const losers = await this.prisma.factCnStockDaily.findMany({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    turnoverCny: {
                        gte: 10000000
                    }
                },
                include: {
                    stock: true
                },
                orderBy: [
                    { ret1dPct: 'asc' }
                ],
                take: limit
            });
            
            return { 
                gainers: gainers.map(item => ({
                    date: targetDate,
                    ticker: item.symbol,
                    name: item.stock?.name || item.symbol,
                    sector_id: item.stock?.sectorId,
                    close_cny: item.closeCny,
                    ret_1d_pct: item.ret1dPct,
                    turnover_cny: item.turnoverCny,
                    mcap_cny: item.mcapCny,
                    rv20: item.rv20
                })),
                losers: losers.map(item => ({
                    date: targetDate,
                    ticker: item.symbol,
                    name: item.stock?.name || item.symbol,
                    sector_id: item.stock?.sectorId,
                    close_cny: item.closeCny,
                    ret_1d_pct: item.ret1dPct,
                    turnover_cny: item.turnoverCny,
                    mcap_cny: item.mcapCny,
                    rv20: item.rv20
                }))
            };
        } catch (error) {
            console.error('获取涨跌幅榜单失败:', error);
            return { gainers: [], losers: [] };
        }
    }

    /**
     * 获取北向资金流数据
     */
    async getNorthboundFlow(date = null) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const data = await this.prisma.factCnMarketOverview.findFirst({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    northboundFlow: {
                        not: null
                    }
                },
                orderBy: {
                    asOf: 'desc'
                }
            });
            
            return data ? {
                date: targetDate,
                northbound_net_cny: data.northboundFlow
            } : null;
        } catch (error) {
            console.error('获取北向资金流数据失败:', error);
            return null;
        }
    }

    /**
     * 获取核心股票数据
     */
    async getCoreStocksData(date = null) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const data = await this.prisma.factCnStockDaily.findMany({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    symbol: {
                        in: this.config.coreStocks
                    }
                },
                include: {
                    stock: true
                }
            });
            
            return data.map(item => ({
                date: targetDate,
                ticker: item.symbol,
                name: item.stock?.name || item.symbol,
                sector_id: item.stock?.sectorId,
                close_cny: item.closeCny,
                ret_1d_pct: item.ret1dPct,
                turnover_cny: item.turnoverCny,
                mcap_cny: item.mcapCny,
                rv20: item.rv20
            }));
        } catch (error) {
            console.error('获取核心股票数据失败:', error);
            return [];
        }
    }

    /**
     * 获取技术指标数据
     */
    async getTechnicalIndicators(date = null) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const data = await this.prisma.factCnStockTechnical.findMany({
                where: {
                    asOf: {
                        gte: new Date(targetDate + 'T00:00:00.000Z'),
                        lt: new Date(targetDate + 'T23:59:59.999Z')
                    },
                    interval: '1d'
                },
                include: {
                    stock: true
                }
            });
            
            return data;
        } catch (error) {
            console.error('获取技术指标数据失败:', error);
            return [];
        }
    }

    /**
     * 获取Redis数据
     */
    async getRedisData() {
        try {
            const keys = await this.redis.keys('cn_market_*');
            const data = {};
            
            for (const key of keys) {
                const value = await this.redis.get(key);
                try {
                    data[key] = JSON.parse(value);
                } catch {
                    data[key] = value;
                }
            }
            
            return data;
        } catch (error) {
            console.error('获取Redis数据失败:', error);
            return {};
        }
    }

    /**
     * 生成每日分析报告
     */
    async generateDailyAnalysis(date = null) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const [
                indexData,
                sectorData,
                symbolData,
                gainersLosers,
                northboundFlow,
                coreStocks,
                technicalData,
                redisData
            ] = await Promise.all([
                this.getCnIndexDaily(targetDate),
                this.getShenWanSectorDaily(targetDate),
                this.getCnSymbolDaily(targetDate),
                this.getTopGainersLosers(targetDate),
                this.getNorthboundFlow(targetDate),
                this.getCoreStocksData(targetDate),
                this.getTechnicalIndicators(targetDate),
                this.getRedisData()
            ]);
            
            const analysisData = {
                date: targetDate,
                market: {
                    indices: indexData,
                    sectors: sectorData,
                    stocks: symbolData
                },
                rankings: gainersLosers,
                flows: northboundFlow,
                coreStocks: coreStocks,
                technical: technicalData,
                redis: redisData
            };
            
            return analysisData;
        } catch (error) {
            console.error('生成每日分析报告失败:', error);
            throw error;
        }
    }
}

export default CNStockService;