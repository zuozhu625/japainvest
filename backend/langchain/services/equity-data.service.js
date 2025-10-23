/**
 * 股票数据服务
 * 统一的股票数据获取和处理服务
 * 支持美股、日股、港股三个市场
 */

import BaseDataService from './base/BaseDataService.js';
import DataValidator from '../utils/data-validator.js';
import { MARKET_CONFIG, TABLE_MAPPING, FIELD_MAPPING, CACHE_CONFIG } from '../config/agent.constants.js';
import moment from 'moment-timezone';

class EquityDataService extends BaseDataService {
  constructor(market, options = {}) {
    super({
      ...options,
      cacheKeyPrefix: `equity:${market}:`
    });
    
    this.market = market; // 'US', 'JP', 'HK'
    this.marketConfig = MARKET_CONFIG.EQUITY[market];
    this.tableMapping = TABLE_MAPPING.EQUITY[market];
    this.fieldMapping = FIELD_MAPPING.EQUITY[market];
    
    if (!this.marketConfig) {
      throw new Error(`不支持的市场: ${market}`);
    }
  }

  /**
   * 获取类型安全的数据库表
   */
  getTables() {
    return {
      snapshot: this.prisma[this.tableMapping.snapshot],
      daily: this.prisma[this.tableMapping.daily],
      technical: this.prisma[this.tableMapping.technical],
      kline: this.prisma[this.tableMapping.kline],
      dimension: this.prisma[this.tableMapping.dimension],
      fundamental: this.prisma[this.tableMapping.fundamental],
      event: this.prisma[this.tableMapping.event]
    };
  }

  /**
   * 获取日度数据
   */
  async getDailyData(symbol, startDate, endDate) {
    const cacheKey = `daily:${symbol}:${startDate}:${endDate}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          
          // 检查表是否存在
          if (!tables.daily) {
            console.warn('⚠️ 日度数据表不存在，跳过查询');
            return [];
          }
          
          const data = await tables.daily.findMany({
            where: {
              symbol: symbol,
              asOf: {
                gte: new Date(startDate),
                lte: new Date(endDate)
              }
            },
            orderBy: {
              asOf: 'asc'
            }
          });

          // 字段映射
          return data.map(item => ({
            date: item.asOf,
            symbol: item.symbol,
            close: item[this.fieldMapping.close],
            ret1dPct: item.ret1dPct,
            turnover: item[this.fieldMapping.turnover],
            mcap: item[this.fieldMapping.mcap], // 修正：使用正确的字段映射
            rv20: item.rv20,
            hi52w: item.hi52w,
            lo52w: item.lo52w,
            earningsDate: item.earningsDate,
            dividend: item.dividend
          }));
        } catch (error) {
          console.warn('⚠️ 获取日度数据失败:', error.message);
          return [];
        }
      },
      CACHE_CONFIG.TTL.LONG
    );
  }

  /**
   * 获取技术指标数据
   */
  async getTechnicalData(symbol, startDate, endDate) {
    const cacheKey = `technical:${symbol}:${startDate}:${endDate}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          
          // 检查表是否存在
          if (!tables.technical) {
            console.warn('⚠️ 技术指标数据表不存在，跳过查询');
            return [];
          }
          
          const data = await tables.technical.findMany({
            where: {
              symbol: symbol,
              interval: '1d',
              asOf: {
                gte: new Date(startDate),
                lte: new Date(endDate)
              }
            },
            orderBy: {
              asOf: 'asc'
            }
          });

          return data.map(item => ({
            date: item.asOf,
            symbol: item.symbol,
            ema20: item.ema20,
            ema50: item.ema50,
            ema200: item.ema200,
            rsi14: item.rsi14,
            macdDif: item.macdDif,
            macdDea: item.macdDea,
            macdHist: item.macdHist,
            bbWidth: item.bbWidth,
            atr14: item.atr14,
            volMa20: item.volMa20,
            rv20: item.rv20,
            goldenCross: item.goldenCross,
            deathCross: item.deathCross
          }));
        } catch (error) {
          console.error('❌ 获取技术指标数据失败:', error);
          return [];
        }
      },
      CACHE_CONFIG.TTL.LONG
    );
  }

  /**
   * 获取K线数据
   */
  async getKlineData(symbol, startDate, endDate) {
    const cacheKey = `kline:${symbol}:${startDate}:${endDate}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          
          // 检查表是否存在
          if (!tables.kline) {
            console.warn('⚠️ K线数据表不存在，跳过查询');
            return [];
          }
          
          const data = await tables.kline.findMany({
            where: {
              symbol: symbol,
              interval: '1d',
              tsOpen: {
                gte: new Date(startDate),
                lte: new Date(endDate)
              }
            },
            orderBy: {
              tsOpen: 'asc'
            }
          });

          // 根据市场获取正确的turnover字段名
          const turnoverField = this.market === 'US' ? 'turnoverUsd' : 
                                this.market === 'JP' ? 'turnoverJpy' : 'turnoverHkd';
          
          return data.map(item => ({
            date: item.tsOpen,
            symbol: item.symbol,
            open: item.open,
            high: item.high,
            low: item.low,
            close: item.close,
            volume: item.volume,
            turnover: item[turnoverField]
          }));
        } catch (error) {
          console.warn('⚠️ 获取K线数据失败:', error.message);
          return [];
        }
      },
      CACHE_CONFIG.TTL.LONG
    );
  }

  /**
   * 获取股票基本信息
   */
  async getStockInfo(symbol) {
    const cacheKey = `info:${symbol}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          
          // 检查表是否存在
          if (!tables.dimension) {
            console.warn('⚠️ 股票维度表不存在，跳过查询');
            return null;
          }
          
          const stock = await tables.dimension.findUnique({
            where: {
              symbol: symbol
            }
          });

          return stock ? {
            symbol: stock.symbol,
            name: stock.name,
            nameEn: stock.nameEn,
            sector: stock.sectorName,
            exchange: stock.exchange,
            currency: stock.currency,
            country: stock.country
          } : null;
        } catch (error) {
          console.warn('⚠️ 获取股票信息失败:', error.message);
          return null;
        }
      },
      CACHE_CONFIG.TTL.DAILY
    );
  }

  /**
   * 获取基本面数据
   */
  async getFundamentalData(symbol) {
    const cacheKey = `fundamental:${symbol}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          
          // 检查表是否存在
          if (!tables.fundamental) {
            console.warn('⚠️ 基本面数据表不存在，跳过查询');
            return null;
          }
          
          const data = await tables.fundamental.findUnique({
            where: {
              market_symbol: {
                market: this.market,
                symbol: symbol
              }
            }
          });

          return data ? {
            symbol: data.symbol,
            peTtm: data.peTtm,
            psTtm: data.psTtm,
            pb: data.pb,
            epsTtm: data.epsTtm,
            revenueTtm: data.revenueTtm,
            profitMargin: data.profitMargin,
            operatingMargin: data.operatingMargin,
            debtToEquity: data.debtToEquity,
            fcf: data.fcf,
            updatedAt: data.updatedAt
          } : null;
        } catch (error) {
          console.warn('⚠️ 获取基本面数据失败:', error.message);
          return null;
        }
      },
      CACHE_CONFIG.TTL.DAILY
    );
  }

  /**
   * 获取事件数据
   */
  async getEventData(symbol, startDate, endDate) {
    const cacheKey = `event:${symbol}:${startDate}:${endDate}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          
          // 检查表是否存在
          if (!tables.event) {
            console.warn('⚠️ 事件数据表不存在，跳过查询');
            return [];
          }
          
          const events = await tables.event.findMany({
            where: {
              market: this.market,
              symbol: symbol,
              eventDate: {
                gte: new Date(startDate),
                lte: new Date(endDate)
              }
            },
            orderBy: {
              eventDate: 'desc'
            }
          });

          return events.map(e => ({
            date: e.eventDate,
            type: e.eventType,
            headline: e.headline,
            surpriseEps: e.surpriseEps,
            surpriseRevenue: e.surpriseRevenue,
            guideChange: e.guideChange,
            impactFlag: e.impactFlag
          }));
        } catch (error) {
          console.warn('⚠️ 获取事件数据失败:', error.message);
          return [];
        }
      },
      CACHE_CONFIG.TTL.MEDIUM
    );
  }

  /**
   * 批量获取历史数据（优化热度评分计算）
   */
  async batchGetHistoricalData(symbols, startDate, endDate) {
    const cacheKey = `batch:daily:${symbols.join(',')}:${startDate}:${endDate}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          const data = await tables.daily.findMany({
            where: {
              symbol: { in: symbols },
              asOf: {
                gte: new Date(startDate),
                lte: new Date(endDate)
              }
            },
            orderBy: {
              asOf: 'asc'
            }
          });

          // 按symbol分组
          const grouped = {};
          data.forEach(item => {
            if (!grouped[item.symbol]) {
              grouped[item.symbol] = [];
            }
            grouped[item.symbol].push(item);
          });

          return grouped;
        } catch (error) {
          console.error('❌ 批量获取历史数据失败:', error);
          return {};
        }
      },
      CACHE_CONFIG.TTL.MEDIUM
    );
  }

  /**
   * 获取热门股票候选（优化版）
   */
  async getHotStockCandidates(startDate, endDate, minMcap = null, minTurnover = null) {
    const cacheKey = `hot:candidates:${startDate}:${endDate}`;
    
    return await this.getCachedData(
      cacheKey,
      async () => {
        try {
          const tables = this.getTables();
          
          // 检查snapshot表是否存在
          if (!tables.snapshot) {
            console.warn('⚠️ snapshot表不存在，跳过热门股票候选查询');
            return [];
          }
          
          const mcapThreshold = minMcap || this.marketConfig.minMcap;
          const turnoverThreshold = minTurnover || this.marketConfig.minTurnover;

          // 构建查询条件
          // 注意：snapshot表的mcapUsd和turnoverUsd字段目前为null
          // 临时只过滤日期，不过滤市值和成交额
          const whereClause = {
            asOf: {
              gte: new Date(startDate),
              lte: new Date(endDate)
            }
            // [this.fieldMapping.mcapSnapshot]: { gte: mcapThreshold },
            // [this.fieldMapping.turnoverSnapshot]: { gte: turnoverThreshold }
          };

          const candidates = await tables.snapshot.findMany({
            where: whereClause,
            orderBy: {
              asOf: 'desc'
            },
            distinct: ['symbol'], // 使用distinct获取每个symbol的最新数据
            take: 100
          });

          return candidates;
        } catch (error) {
          console.warn('⚠️ 获取热门股票候选失败:', error.message);
          return [];
        }
      },
      CACHE_CONFIG.TTL.SHORT // 热门股票缓存时间较短
    );
  }

  /**
   * 收集完整的分析数据
   */
  async collectAnalysisData(symbol, startDate, endDate) {
    try {
      console.log(`📊 收集${this.market}市场${symbol}分析数据...`);

      // 并行获取所有数据
      const [
        dailyData,
        technicalData,
        klineData,
        stockInfo,
        fundamentalData,
        eventData
      ] = await Promise.all([
        this.getDailyData(symbol, startDate, endDate),
        this.getTechnicalData(symbol, startDate, endDate),
        this.getKlineData(symbol, startDate, endDate),
        this.getStockInfo(symbol),
        this.getFundamentalData(symbol),
        this.getEventData(symbol, startDate, endDate)
      ]);

      // 数据验证
      const validationResults = {
        daily: DataValidator.validatePriceData(dailyData),
        technical: DataValidator.validateTechnicalData(technicalData),
        kline: DataValidator.validateDataQuality(klineData, {
          requiredFields: ['open', 'high', 'low', 'close'],
          minRecords: 5,
          dataType: 'K线'
        })
      };

      // 记录验证结果
      Object.entries(validationResults).forEach(([key, result]) => {
        DataValidator.logValidationResult(result, key);
      });

      return {
        market: this.market,
        symbol,
        stockInfo,
        dailyData,
        technicalData,
        klineData,
        fundamentalData,
        eventData,
        validation: DataValidator.generateValidationReport(validationResults),
        analysisPeriod: {
          start: new Date(startDate),
          end: new Date(endDate),
          days: moment(endDate).diff(moment(startDate), 'days')
        }
      };
    } catch (error) {
      console.error('❌ 收集分析数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取服务状态
   */
  getStatus() {
    return {
      ...super.getStatus(),
      market: this.market,
      marketConfig: this.marketConfig,
      supportedTables: Object.keys(this.tableMapping)
    };
  }
}

export default EquityDataService;

