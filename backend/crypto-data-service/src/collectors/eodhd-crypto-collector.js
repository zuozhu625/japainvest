/**
 * EODHD Crypto数据收集器
 * 使用EODHD API获取加密货币数据
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';
import dotenv from 'dotenv';

dotenv.config();

class EODHDCryptoCollector {
    constructor() {
        this.apiKey = process.env.EODHD_API_KEY;
        this.baseURL = process.env.EODHD_BASE_URL || 'https://eodhd.com/api';
        this.prisma = new PrismaClient();
        
        // 主要加密货币列表 (使用.CC后缀)
        this.majorCryptos = [
            'BTC-USD.CC', 'ETH-USD.CC', 'BNB-USD.CC', 'XRP-USD.CC', 'ADA-USD.CC',
            'SOL-USD.CC', 'DOGE-USD.CC', 'DOT-USD.CC', 'MATIC-USD.CC', 'LTC-USD.CC',
            'SHIB-USD.CC', 'TRX-USD.CC', 'AVAX-USD.CC', 'UNI-USD.CC', 'LINK-USD.CC',
            'ATOM-USD.CC', 'XMR-USD.CC', 'ETC-USD.CC', 'BCH-USD.CC', 'NEAR-USD.CC'
        ];
        
        this.requestDelay = 1000; // 1秒延迟，避免速率限制
    }

    /**
     * 安全的API请求
     */
    async makeRequest(endpoint, params = {}) {
        try {
            const url = `${this.baseURL}/${endpoint}`;
            const response = await axios.get(url, {
                params: {
                    api_token: this.apiKey,
                    fmt: 'json',
                    ...params
                },
                timeout: 30000
            });
            
            return response.data;
        } catch (error) {
            logger.error(`❌ EODHD API请求失败 [${endpoint}]:`, error.message);
            throw error;
        }
    }

    /**
     * 获取实时加密货币数据
     */
    async fetchRealTimeData(symbols = null) {
        try {
            const targetSymbols = symbols || this.majorCryptos;
            const results = [];
            
            logger.info(`📊 开始获取 ${targetSymbols.length} 个加密货币的实时数据...`);
            
            for (const symbol of targetSymbols) {
                try {
                    await new Promise(resolve => setTimeout(resolve, this.requestDelay));
                    
                    // 使用real-time端点获取实时数据
                    const data = await this.makeRequest(`real-time/${symbol}`);
                    
                    if (data && data.code) {
                        const price = parseFloat(data.close) || 0;
                        const change = parseFloat(data.change) || 0;
                        const changePercent = parseFloat(data.change_p) || 0;
                        const volume = parseFloat(data.volume) || 0;
                        
                        const cryptoData = {
                            symbol: symbol.replace('-USD.CC', ''),
                            name: data.code,
                            price: price,
                            change_24h: change,
                            change_percentage_24h: changePercent,
                            volume_24h: volume,
                            market_cap: 0, // 实时数据中没有市值信息
                            circulating_supply: 0,
                            total_supply: 0,
                            max_supply: 0,
                            last_updated: new Date(data.timestamp * 1000),
                            source: 'EODHD'
                        };
                        
                        results.push(cryptoData);
                        logger.info(`✅ ${symbol}: $${price.toLocaleString()} (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%)`);
                    }
                } catch (error) {
                    logger.error(`❌ 获取 ${symbol} 数据失败:`, error.message);
                    continue;
                }
            }
            
            logger.success(`🎯 成功获取 ${results.length}/${targetSymbols.length} 个加密货币数据`);
            return results;
            
        } catch (error) {
            logger.error('❌ 获取实时加密货币数据失败:', error.message);
            throw error;
        }
    }

    /**
     * 获取历史K线数据
     */
    async fetchHistoricalData(symbol, period = 'd', from = null, to = null) {
        try {
            const params = {
                period: period // d=daily, w=weekly, m=monthly
            };
            
            if (from) params.from = from;
            if (to) params.to = to;
            
            const data = await this.makeRequest(`eod/${symbol}`, params);
            
            if (Array.isArray(data)) {
                return data.map(item => ({
                    symbol: symbol.replace('-USD', ''),
                    date: item.date,
                    open: parseFloat(item.open),
                    high: parseFloat(item.high),
                    low: parseFloat(item.low),
                    close: parseFloat(item.close),
                    volume: parseFloat(item.volume),
                    adjusted_close: parseFloat(item.adjusted_close)
                }));
            }
            
            return [];
        } catch (error) {
            logger.error(`❌ 获取 ${symbol} 历史数据失败:`, error.message);
            return [];
        }
    }

    /**
     * 保存市场数据到数据库
     */
    async saveMarketData(cryptoDataList) {
        try {
            logger.info(`💾 开始保存 ${cryptoDataList.length} 条加密货币数据...`);
            
            const savedCount = 0;
            const errors = [];
            
            for (const cryptoData of cryptoDataList) {
                try {
                    await this.prisma.fact_crypto_market_daily.create({
                        data: {
                            symbol: cryptoData.symbol,
                            name: cryptoData.name,
                            price_usd: cryptoData.price,
                            market_cap_usd: cryptoData.market_cap,
                            volume_24h_usd: cryptoData.volume_24h,
                            change_24h: cryptoData.change_24h,
                            change_percentage_24h: cryptoData.change_percentage_24h,
                            last_updated: cryptoData.last_updated,
                            data_source: cryptoData.source,
                            createdAt: new Date(),
                            updatedAt: new Date()
                        }
                    });
                    
                } catch (error) {
                    errors.push(`${cryptoData.symbol}: ${error.message}`);
                    continue;
                }
            }
            
            const successCount = cryptoDataList.length - errors.length;
            logger.success(`✅ 成功保存 ${successCount}/${cryptoDataList.length} 条数据`);
            
            if (errors.length > 0) {
                logger.warn(`⚠️ ${errors.length} 条数据保存失败:`, errors.slice(0, 5));
            }
            
            return { success: successCount, errors: errors.length };
            
        } catch (error) {
            logger.error('❌ 保存加密货币数据失败:', error.message);
            throw error;
        }
    }

    /**
     * 执行完整的数据收集流程
     */
    async collectData() {
        try {
            logger.info('🚀 开始EODHD加密货币数据收集...');
            
            // 1. 获取实时数据
            const marketData = await this.fetchRealTimeData();
            
            if (marketData.length === 0) {
                logger.warn('⚠️ 未获取到任何市场数据');
                return { success: false, message: '未获取到市场数据' };
            }
            
            // 2. 保存到数据库
            const saveResult = await this.saveMarketData(marketData);
            
            // 3. 返回结果
            const result = {
                success: true,
                timestamp: new Date(),
                collected: marketData.length,
                saved: saveResult.success,
                errors: saveResult.errors,
                data_source: 'EODHD'
            };
            
            logger.success(`🎯 EODHD数据收集完成: ${result.saved}/${result.collected} 条数据已保存`);
            return result;
            
        } catch (error) {
            logger.error('❌ EODHD数据收集失败:', error.message);
            return {
                success: false,
                error: error.message,
                timestamp: new Date()
            };
        }
    }

    /**
     * 获取支持的加密货币列表
     */
    async getSupportedCryptos() {
        try {
            const data = await this.makeRequest('exchanges/CC');
            return data || [];
        } catch (error) {
            logger.error('❌ 获取支持的加密货币列表失败:', error.message);
            return [];
        }
    }

    /**
     * 测试API连接
     */
    async testConnection() {
        try {
            logger.info('🔍 测试EODHD API连接...');
            
            // 测试获取BTC实时数据
            const data = await this.makeRequest('real-time/BTC-USD.CC');
            
            if (data && data.code) {
                logger.success(`✅ EODHD API连接成功! BTC价格: $${parseFloat(data.close).toLocaleString()}`);
                return true;
            } else {
                logger.error('❌ API响应格式不正确');
                return false;
            }
        } catch (error) {
            logger.error('❌ EODHD API连接失败:', error.message);
            return false;
        }
    }

    /**
     * 清理资源
     */
    async cleanup() {
        try {
            await this.prisma.$disconnect();
            logger.info('🧹 EODHD收集器资源清理完成');
        } catch (error) {
            logger.error('❌ 资源清理失败:', error.message);
        }
    }
}

export default EODHDCryptoCollector;