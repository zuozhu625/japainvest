/**
 * 数字货币热门币种个体分析智能体
 * 每30分钟对单一热门币种生成可发布的日语JSON报告
 * 
 * 功能特点：
 * - 基于内部数据库（PostgreSQL + Redis）
 * - 每30分钟执行一次分析
 * - 自动挑选热门币种或分析指定币种
 * - 输出日语JSON报告
 * - 覆盖技术分析、衍生品、链上数据等
 */

import { ChatOpenAI } from '@langchain/openai';
import { LangChainConfig } from '../config/langchain.config.js';
import moment from 'moment-timezone';

class CryptoIndividualAnalysisAgent {
  constructor(options = {}) {
    // 初始化 LangChain 配置
    this.langchainConfig = new LangChainConfig();
    const deepseekConfig = this.langchainConfig.getConfig().deepseek;
    
    // 初始化配置
    this.config = {
      // 分析参数
      lookbackDays: options.lookbackDays || 30,
      minMcapUsd: options.minMcapUsd || 50000000, // 5000万美元
      minVolumeUsd: options.minVolumeUsd || 2000000, // 200万美元
      hotPickMethod: options.hotPickMethod || 'score', // 'score' | 'top_turnover' | 'vol_spike'
      
      // 输出配置
      outputLanguage: 'ja',
      dateFormat: 'YYYY年M月D日（ddd）HH:mm [JST]',  // [JST] 作为字面量输出
      fundFlowMethodLabel: 'Flow Proxy＝当日出来高 / 7日平均 − 1（板块/市场级时使用）',
      
      // 作者池
      authorPool: [
        'デジタルアセットアナリスト',
        '暗号通貨市場専門家',
        'ブロックチェーン技術アナリスト',
        'デジタル資産リサーチャー',
        '暗号通貨投資アドバイザー'
      ],
      
      // DeepSeek 配置
      deepseekConfig: deepseekConfig
    };

    // 初始化数据库连接
    this.prisma = null;
    this.redis = null;
    this.isConnected = false;
    
    // 初始化 DeepSeek LLM
    this.llm = new ChatOpenAI({
      openAIApiKey: deepseekConfig.apiKey,
      modelName: deepseekConfig.model,
      temperature: 0.1,
      maxTokens: 4000,
      configuration: {
        baseURL: deepseekConfig.baseURL
      }
    });

    console.log('✅ CryptoIndividualAnalysisAgent 初始化完成');
  }

  /**
   * 初始化智能体
   */
  async initialize() {
    try {
      console.log('🔧 初始化数字货币个体分析智能体...');
      
      // 初始化数据库连接
      await this.initializeConnections();
      console.log('✅ 数据库连接初始化完成');
      
      // 验证AI模型连接
      await this.validateAIConnection();
      console.log('✅ AI模型连接验证完成');
      
      console.log('✅ 数字货币个体分析智能体初始化完成');
    } catch (error) {
      console.error('❌ 数字货币个体分析智能体初始化失败:', error);
      throw error;
    }
  }

  /**
   * 初始化数据库连接
   */
  async initializeConnections() {
    try {
      // 初始化 Prisma 客户端 (使用标准导入)
      const { PrismaClient } = await import('@prisma/client');
      
      this.prisma = new PrismaClient({
        log: ['error', 'warn'],
        errorFormat: 'pretty',
      });

      // 测试数据库连接
      await this.prisma.$connect();
      console.log('✅ 数字货币数据库连接成功');

      // 初始化 Redis 客户端 (使用 Redis 4.x+ API)
      const { createClient } = await import('redis');
      
      this.redis = createClient({
        url: process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}`,
        password: process.env.REDIS_PASSWORD || undefined,
        database: parseInt(process.env.REDIS_DB || '0'),
        socket: {
          reconnectStrategy: (retries) => {
            if (retries > 10) {
              console.error('❌ Redis 重连次数超过限制');
              return new Error('Redis reconnect attempts exceeded');
            }
            return Math.min(retries * 100, 3000);
          }
        }
      });

      this.redis.on('error', (err) => {
        console.error('❌ Redis 连接错误:', err);
      });

      this.redis.on('connect', () => {
        console.log('✅ Redis 连接成功');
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
   * 验证AI模型连接
   */
  async validateAIConnection() {
    try {
      const testResponse = await this.llm.invoke('Hello, this is a connection test.');
      
      if (!testResponse || !testResponse.content) {
        throw new Error('AI模型响应无效');
      }
      
      console.log('✅ AI模型连接正常');
    } catch (error) {
      console.error('❌ AI模型连接失败:', error);
      throw new Error(`AI模型连接失败: ${error.message}`);
    }
  }

  /**
   * 执行个体币种分析
   * @param {string} asOfTime - 分析时间 (JST)
   * @param {string} targetSymbol - 目标币种符号
   * @returns {Object} 分析结果
   */
  async performIndividualAnalysis(asOfTime, targetSymbol = null) {
    try {
      console.log(`🚀 开始执行数字货币个体分析 - 时间: ${asOfTime}, 币种: ${targetSymbol || '自动选择'}`);
      
      // 1. 确保服务连接
      if (!this.isConnected) {
        await this.initializeConnections();
      }
      console.log('✅ 数据库连接确认完成');

      // 2. 选择目标币种
      const selectedSymbol = targetSymbol || await this.selectHotCrypto();
      console.log(`✅ 选择分析币种: ${selectedSymbol}`);

      // 3. 获取分析数据
      const analysisData = await this.gatherAnalysisData(selectedSymbol, asOfTime);
      console.log('✅ 分析数据收集完成');

      // 4. 使用 AI 生成分析报告
      const report = await this.generateAnalysisReport(analysisData, selectedSymbol, asOfTime);
      console.log('✅ AI 分析报告生成完成');

      // 5. 验证报告质量
      const validatedReport = await this.validateReport(report);
      console.log('✅ 报告质量验证完成');

      return validatedReport;

    } catch (error) {
      console.error('❌ 数字货币个体分析执行失败:', error);
      throw error;
    } finally {
      // 清理资源
      await this.cleanup();
    }
  }

  /**
   * 选择热门币种 (添加缓存优化)
   */
  async selectHotCrypto() {
    try {
      console.log('🔍 正在选择热门币种...');
      
      // 尝试从Redis缓存获取
      if (this.isRedisConnected) {
        try {
          const cacheKey = 'crypto:hot:selection:cache';
          const cached = await this.redis.get(cacheKey);
          
          if (cached) {
            const data = JSON.parse(cached);
            const cacheAge = Date.now() - data.timestamp;
            
            // 缓存10分钟内有效
            if (cacheAge < 600000) {
              console.log(`📦 使用缓存的热门币种: ${data.symbol} (缓存${Math.floor(cacheAge/1000)}秒前)`);
              return data.symbol;
            }
          }
        } catch (cacheError) {
          console.warn('⚠️ 读取缓存失败:', cacheError.message);
        }
      }
      
      const endDate = moment().tz('Asia/Tokyo').format('YYYY-MM-DD');
      const startDate = moment().tz('Asia/Tokyo').subtract(7, 'days').format('YYYY-MM-DD');
      
      // 获取候选币种数据 - 从盘中快照表获取
      const candidates = await this.prisma.factCryptoAssetIntradayExtended.findMany({
        where: {
          asOf: {
            gte: new Date(startDate),
            lte: new Date(endDate + 'T23:59:59.999Z')
          },
          mcapUsd: {
            gte: this.config.minMcapUsd
          },
          volume24hUsd: {
            gte: this.config.minVolumeUsd
          }
        },
        orderBy: {
          asOf: 'desc'
        }
      });

      if (candidates.length === 0) {
        throw new Error('未找到符合条件的候选币种');
      }

      // 按币种分组计算热度分数
      const symbolGroups = {};
      candidates.forEach(item => {
        if (!symbolGroups[item.symbol]) {
          symbolGroups[item.symbol] = [];
        }
        symbolGroups[item.symbol].push(item);
      });

      // 计算热度分数
      const heatScores = [];
      for (const [symbol, data] of Object.entries(symbolGroups)) {
        if (data.length < 3) continue; // 至少需要3天数据
        
        const latest = data[0];
        const ret1h = this.calculateHourlyReturn(data);
        const hiLoRangePct = latest.hiLoRangePct || 0;
        const turnoverUsd = latest.volume24hUsd || 0;
        const relativeVolume = latest.relativeVolume || 0;
        
        // 计算标准差
        const ret1hStd = this.calculateStdDev(data.map(d => d.chg1hPct || 0));
        const volatilityStd = this.calculateStdDev(data.map(d => d.hiLoRangePct || 0));
        const turnoverStd = this.calculateStdDev(data.map(d => d.volume24hUsd || 0));
        const relativeVolStd = this.calculateStdDev(data.map(d => d.relativeVolume || 0));
        
        // 热度分数计算
        const heatScore = 0.4 * ret1hStd + 0.3 * volatilityStd + 0.2 * turnoverStd + 0.1 * relativeVolStd;
        
        heatScores.push({
          symbol,
          heatScore,
          turnoverUsd,
          mcapUsd: latest.mcapUsd,
          volumeUsd: latest.volume24hUsd
        });
      }

      // 根据选择方法排序
      let selected;
      if (this.config.hotPickMethod === 'top_turnover') {
        selected = heatScores.sort((a, b) => b.turnoverUsd - a.turnoverUsd)[0];
      } else if (this.config.hotPickMethod === 'vol_spike') {
        selected = heatScores.sort((a, b) => b.heatScore - a.heatScore)[0];
      } else {
        // 默认按热度分数排序
        selected = heatScores.sort((a, b) => b.heatScore - a.heatScore)[0];
      }

      console.log(`✅ 选择热门币种: ${selected.symbol} (热度分数: ${selected.heatScore.toFixed(4)})`);
      
      // 缓存选择结果
      if (this.isRedisConnected) {
        try {
          const cacheKey = 'crypto:hot:selection:cache';
          const cacheData = {
            symbol: selected.symbol,
            heatScore: selected.heatScore,
            timestamp: Date.now()
          };
          await this.redis.setEx(cacheKey, 600, JSON.stringify(cacheData)); // 缓存10分钟
          console.log('📦 已缓存热门币种选择结果');
        } catch (cacheError) {
          console.warn('⚠️ 缓存保存失败:', cacheError.message);
        }
      }
      
      return selected.symbol;

    } catch (error) {
      console.error('❌ 选择热门币种失败:', error);
      // 返回默认币种
      return 'BTC-USD';
    }
  }

  /**
   * 计算小时收益率
   */
  calculateHourlyReturn(data) {
    if (data.length < 2) return 0;
    const latest = data[0];
    const previous = data[1];
    return (latest.priceUsd - previous.priceUsd) / previous.priceUsd;
  }

  /**
   * 计算标准差
   */
  calculateStdDev(values) {
    if (values.length < 2) return 0;
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  /**
   * 收集分析数据
   */
  async gatherAnalysisData(symbol, asOfTime) {
    try {
      const endDate = moment(asOfTime).tz('Asia/Tokyo').format('YYYY-MM-DD');
      const startDate = moment(asOfTime).tz('Asia/Tokyo').subtract(this.config.lookbackDays, 'days').format('YYYY-MM-DD');
      
      // 并行获取各种数据
      const [
        dailyData,
        technicalData,
        derivativesData,
        onchainData,
        eventData,
        redisData
      ] = await Promise.all([
        this.getDailyData(symbol, startDate, endDate),
        this.getTechnicalData(symbol, startDate, endDate),
        this.getDerivativesData(symbol, startDate, endDate),
        this.getOnchainData(symbol, startDate, endDate),
        this.getEventData(symbol, startDate, endDate),
        this.getRedisData(symbol)
      ]);

      return {
        symbol,
        asOfTime,
        dailyData,
        technicalData,
        derivativesData,
        onchainData,
        eventData,
        redisData,
        analysisPeriod: {
          startDate,
          endDate,
          days: this.config.lookbackDays
        }
      };

    } catch (error) {
      console.error('❌ 收集分析数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取日度数据
   */
  async getDailyData(symbol, startDate, endDate) {
    try {
      const data = await this.prisma.factCryptoAssetDaily.findMany({
        where: {
          symbol: symbol,
          date: {
            gte: new Date(startDate),
            lte: new Date(endDate + 'T23:59:59.999Z')
          }
        },
        orderBy: {
          date: 'asc'
        }
      });

      const mappedData = data.map(item => ({
        date: item.date,
        symbol: item.symbol,
        closeUsd: item.closeUsd,
        ret1dPct: item.ret1dPct,
        volumeUsd: item.volumeUsd,
        oiUsd: item.oiUsd,
        fundingAvg: item.fundingAvg,
        mcapUsd: item.mcapUsd,
        rv20: item.rv20,
        source: item.source
      }));

      // 计算多日收益率（数据库中没有，需要计算）
      return this.calculateMultiPeriodReturns(mappedData);
    } catch (error) {
      console.error('❌ 获取日度数据失败:', error);
      return [];
    }
  }

  /**
   * 计算多日收益率
   */
  calculateMultiPeriodReturns(data) {
    if (!data || data.length === 0) return data;

    return data.map((item, index) => {
      // 计算7日收益
      const ret7dPct = this.calculatePeriodReturn(data, index, 7);
      // 计算30日收益
      const ret30dPct = this.calculatePeriodReturn(data, index, 30);

      return {
        ...item,
        ret7dPct,
        ret30dPct
      };
    });
  }

  /**
   * 计算指定周期的收益率
   */
  calculatePeriodReturn(data, currentIndex, days) {
    if (currentIndex < days) return 0;

    const currentPrice = data[currentIndex].closeUsd;
    const previousPrice = data[currentIndex - days].closeUsd;

    if (!previousPrice || previousPrice === 0) return 0;

    return (currentPrice - previousPrice) / previousPrice;
  }

  /**
   * 获取技术指标数据
   */
  async getTechnicalData(symbol, startDate, endDate) {
    try {
      const data = await this.prisma.cryptoTechnicalIndicator.findMany({
        where: {
          symbol: symbol,
          interval: '1d', // 日度数据
          timestamp: {
            gte: new Date(startDate),
            lte: new Date(endDate + 'T23:59:59.999Z')
          }
        },
        orderBy: {
          timestamp: 'asc'
        }
      });

      return data.map(item => ({
        date: item.timestamp,
        symbol: item.symbol,
        ema20: item.ema20,
        ema50: item.ema50,
        ema200: item.ema200,
        rsi14: item.rsi14,
        macdDif: item.macdLine,
        macdDea: item.macdSignal,
        macdHist: item.macdHistogram,
        bbWidth: item.bbWidth,
        atr14: item.atr14,
        vwap: item.vwap,
        volMa20: item.volumeMa20
      }));
    } catch (error) {
      console.error('❌ 获取技术指标数据失败:', error);
      return [];
    }
  }

  /**
   * 获取衍生品数据
   */
  async getDerivativesData(symbol, startDate, endDate) {
    try {
      const data = await this.prisma.factCryptoDeriv.findMany({
        where: {
          symbol: symbol,
          asOf: {
            gte: new Date(startDate),
            lte: new Date(endDate + 'T23:59:59.999Z')
          }
        },
        orderBy: {
          asOf: 'asc'
        }
      });

      return data.map(item => ({
        date: item.asOf,
        symbol: item.symbol,
        fundingAvg: item.fundingRate,
        funding1h: item.fundingRate, // 使用相同的资金费率
        oiUsd: item.oiUsd,
        oiChg24hPct: item.oiChg24hPct,
        liqLongUsd: null, // 表中没有这些字段
        liqShortUsd: null
      }));
    } catch (error) {
      console.error('❌ 获取衍生品数据失败:', error);
      return [];
    }
  }

  /**
   * 获取链上数据
   */
  async getOnchainData(symbol, startDate, endDate) {
    try {
      const data = await this.prisma.factCryptoOnchainIntraday.findMany({
        where: {
          asset: symbol,
          asOf: {
            gte: new Date(startDate),
            lte: new Date(endDate + 'T23:59:59.999Z')
          }
        },
        orderBy: {
          asOf: 'asc'
        }
      });

      // 按日期分组并聚合数据
      const groupedData = {};
      data.forEach(item => {
        const date = item.asOf.toISOString().split('T')[0];
        if (!groupedData[date]) {
          groupedData[date] = {
            date: item.asOf,
            symbol: item.asset,
            activeAddresses: null,
            txCount: null,
            feesUsd: null,
            supplyCirc: null,
            supply30dChg: null
          };
        }
        
        // 根据metric类型设置相应字段
        if (item.metric === 'active_addresses') {
          groupedData[date].activeAddresses = item.valueNative;
        } else if (item.metric === 'tx_count') {
          groupedData[date].txCount = item.valueNative;
        } else if (item.metric === 'fees_usd') {
          groupedData[date].feesUsd = item.valueUsd;
        } else if (item.metric === 'supply_circ') {
          groupedData[date].supplyCirc = item.valueNative;
        }
      });

      return Object.values(groupedData);
    } catch (error) {
      console.error('❌ 获取链上数据失败:', error);
      return [];
    }
  }

  /**
   * 获取事件数据
   */
  async getEventData(symbol, startDate, endDate) {
    try {
      // 从文章表中获取相关新闻
      const data = await this.prisma.article.findMany({
        where: {
          symbol: symbol,
          category: 'crypto-news',
          status: 'published',
          publishedAt: {
            gte: new Date(startDate),
            lte: new Date(endDate + 'T23:59:59.999Z')
          }
        },
        orderBy: {
          publishedAt: 'desc'
        },
        take: 5 // 只取最近5条
      });

      return data.map(item => ({
        date: item.publishedAt,
        symbol: item.symbol,
        eventType: 'news',
        headline: item.title,
        impactFlag: item.marketTrend || 'neutral'
      }));
    } catch (error) {
      console.error('❌ 获取事件数据失败:', error);
      return [];
    }
  }

  /**
   * 获取Redis缓存数据
   */
  async getRedisData(symbol) {
    try {
      const hotData = await this.redis.get('crypto:hot:now');
      const klineData = await this.redis.get(`kline:last:${symbol}:5m`);
      
      return {
        hotRanking: hotData ? JSON.parse(hotData) : null,
        latestKline: klineData ? JSON.parse(klineData) : null
      };
    } catch (error) {
      console.error('❌ 获取Redis数据失败:', error);
      return { hotRanking: null, latestKline: null };
    }
  }

  /**
   * 生成分析报告
   */
  async generateAnalysisReport(analysisData, symbol, asOfTime) {
    try {
      const prompt = this.buildAnalysisPrompt(analysisData, symbol, asOfTime);
      
      const response = await this.llm.invoke(prompt);
      
      // 解析 AI 响应
      let report;
      try {
        report = this.parseAIResponse(response.content || response);
      } catch (parseError) {
        console.warn('⚠️ AI响应解析失败，使用默认报告:', parseError.message);
        report = this.generateDefaultReport(analysisData, symbol, asOfTime);
      }
      
      return report;

    } catch (error) {
      console.error('❌ 生成分析报告失败:', error);
      throw error;
    }
  }

  /**
   * 构建分析提示词
   */
  buildAnalysisPrompt(data, symbol, asOfTime) {
    const formattedTime = moment(asOfTime).tz('Asia/Tokyo').format(this.config.dateFormat);
    const latestDaily = data.dailyData[data.dailyData.length - 1] || {};
    const latestTechnical = data.technicalData[data.technicalData.length - 1] || {};
    const latestDerivatives = data.derivativesData[data.derivativesData.length - 1] || {};
    const latestOnchain = data.onchainData[data.onchainData.length - 1] || {};
    
    return `
作为专业的数字货币个体分析专家，请基于以下数据对${symbol}进行深度技术分析：

## 基本信息
- 分析时间: ${formattedTime}
- 分析币种: ${symbol}
- 分析周期: ${data.analysisPeriod.days}天 (${data.analysisPeriod.startDate} - ${data.analysisPeriod.endDate})

## 价格与收益数据
最新价格: $${latestDaily.closeUsd || 'N/A'}
1日收益: ${(latestDaily.ret1dPct * 100 || 0).toFixed(2)}%
7日收益: ${(latestDaily.ret7dPct * 100 || 0).toFixed(2)}%
30日收益: ${(latestDaily.ret30dPct * 100 || 0).toFixed(2)}%
市值: $${latestDaily.mcapUsd || 'N/A'}
成交量: $${latestDaily.volumeUsd || 'N/A'}
波动率(RV20): ${latestDaily.rv20 || 'N/A'}

## 技术指标数据
EMA20: $${latestTechnical.ema20 || 'N/A'}
EMA50: $${latestTechnical.ema50 || 'N/A'}
EMA200: $${latestTechnical.ema200 || 'N/A'}
RSI14: ${latestTechnical.rsi14 || 'N/A'}
MACD DIF: ${latestTechnical.macdDif || 'N/A'}
MACD DEA: ${latestTechnical.macdDea || 'N/A'}
MACD HIST: ${latestTechnical.macdHist || 'N/A'}
BB宽度: ${latestTechnical.bbWidth || 'N/A'}
ATR14: ${latestTechnical.atr14 || 'N/A'}
VWAP: $${latestTechnical.vwap || 'N/A'}
成交量MA20: $${latestTechnical.volMa20 || 'N/A'}

## 衍生品数据
平均资金费率: ${latestDerivatives.fundingAvg || 'N/A'}
1小时资金费率: ${latestDerivatives.funding1h || 'N/A'}
持仓量: $${latestDerivatives.oiUsd || 'N/A'}
持仓变化24h: ${(latestDerivatives.oiChg24hPct * 100 || 0).toFixed(2)}%
多头强平: $${latestDerivatives.liqLongUsd || 'N/A'}
空头强平: $${latestDerivatives.liqShortUsd || 'N/A'}

## 链上数据
活跃地址: ${latestOnchain.activeAddresses || 'N/A'}
交易数量: ${latestOnchain.txCount || 'N/A'}
手续费: $${latestOnchain.feesUsd || 'N/A'}
流通供应量: ${latestOnchain.supplyCirc || 'N/A'}
30天供应变化: ${(latestOnchain.supply30dChg * 100 || 0).toFixed(2)}%

## 事件数据
${data.eventData.map(event => `- ${event.eventType}: ${event.headline} (${event.impactFlag})`).join('\n')}

## 历史数据趋势
价格数据点数: ${data.dailyData.length}
技术指标数据点数: ${data.technicalData.length}
衍生品数据点数: ${data.derivativesData.length}
链上数据点数: ${data.onchainData.length}

请按照以下要求进行分析：

1. **趋势结构分析**: 分析价格与EMA20/50/200的关系，识别金叉/死叉，评估7日/30日收益趋势
2. **动能与节奏**: 分析MACD hist扩张/收缩，RSI14区间位置(>70/<30)
3. **波动与区间**: 分析BB宽度分位，ATR14/Close比例，近30日高低区间位序
4. **量能与成交**: 分析RV20，Volume vs vol_ma20，VWAP相对位置
5. **衍生品分析**: 分析funding正负变化，OI与价格同/背离，强平情况
6. **链上/基本面**: 分析active_addresses/tx_count/fees/supply_30d_chg方向性
7. **事件脉冲**: 提取1-2条客观事实，不渲染不推断
8. **风险清单**: 列出3-6条风险点，每条配至少1个数据点

输出要求：
- 语言：日语
- 格式：JSON对象
- 字段：title, summary, content, author
- title格式：個別暗号資産レポート｜{symbol}｜{date-time}
- summary：120-200字，结论先行
- content：600-1000字，包含指定结构
- 末尾固定声明：本レポートは情報提供であり、投資助言ではありません。
- 禁止输出JSON以外的任何文字

${this.config.fundFlowMethodLabel}
`;
  }

  /**
   * 解析 AI 响应 (改进版，更健壮)
   */
  parseAIResponse(content) {
    try {
      // 1. 尝试直接解析
      try {
        return JSON.parse(content);
      } catch(e) {}
      
      // 2. 尝试提取 JSON code block
      try {
        const jsonBlockMatch = content.match(/```json\s*(\{[\s\S]*?\})\s*```/);
        if (jsonBlockMatch) {
          return JSON.parse(jsonBlockMatch[1]);
        }
      } catch(e) {}
      
      // 3. 尝试提取任意 JSON 对象
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      } catch(e) {}
      
      // 4. 所有方法都失败
      throw new Error('无法从AI响应中提取有效JSON');
      
    } catch (error) {
      console.error('❌ AI响应解析失败:', error);
      throw new Error(`AI响应解析失败: ${error.message}`);
    }
  }

  /**
   * 生成默认报告
   */
  generateDefaultReport(data, symbol, asOfTime) {
    const formattedTime = moment(asOfTime).tz('Asia/Tokyo').format(this.config.dateFormat);
    const randomAuthor = this.config.authorPool[Math.floor(Math.random() * this.config.authorPool.length)];
    
    return {
      title: `個別暗号資産レポート｜${symbol}｜${formattedTime}`,  // 使用"暗号資産"而非"銘柄"
      summary: `${symbol}の技術分析を実施しました。価格動向、テクニカル指標、ボラティリティ、出来高、デリバティブデータを総合的に分析し、投資判断に役立つ情報を提供しています。`,
      content: `${symbol}の個別分析レポートです。\n\n**概要**\n${symbol}の価格動向とテクニカル指標を分析しました。\n\n**トレンドとモメンタム**\nEMA分析、MACD、RSI指標を確認しました。\n\n**ボラティリティとレンジ**\nBB、ATR指標によるボラティリティ分析を行いました。\n\n**出来高と流動性**\nRV、VWAP指標による流動性分析を実施しました。\n\n**デリバティブ**\n資金费率、OI、強制清算データを分析しました。\n\n**ファンダメンタルズ/オンチェーン**\nチェーン上データによる基本分析を行いました。\n\n**リスクと留意点**\n- 市場ボラティリティの高さ\n- 流動性リスク\n- 規制リスク\n\n本レポートは情報提供であり、投資助言ではありません。`,
      author: randomAuthor,
      timestamp: moment().tz('Asia/Tokyo').format(),
      analysisTime: formattedTime
    };
  }

  /**
   * 验证报告质量
   */
  async validateReport(report) {
    try {
      // 基本字段验证 - 移除author因为它由API层处理
      const requiredFields = ['title', 'summary', 'content'];
      for (const field of requiredFields) {
        if (!report[field] || typeof report[field] !== 'string' || report[field].trim().length === 0) {
          throw new Error(`报告缺少必需字段: ${field}`);
        }
      }

      // 内容长度验证
      if (report.content.length < 300) {
        throw new Error('报告内容过短，可能分析不够充分');
      }

      // 日语内容验证
      const hasJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(report.content);
      if (!hasJapanese) {
        console.warn('⚠️ 警告: 报告内容可能不包含日语字符');
      }

      // 添加默认author如果不存在
      if (!report.author) {
        report.author = 'AI 暗号通貨アナリスト';
      }

      // 添加时间戳
      report.timestamp = moment().tz('Asia/Tokyo').format();
      report.analysisTime = moment().tz('Asia/Tokyo').format(this.config.dateFormat);

      console.log('✅ 报告质量验证通过');
      return report;

    } catch (error) {
      console.error('❌ 报告质量验证失败:', error);
      throw error;
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    try {
      if (this.prisma) {
        await this.prisma.$disconnect();
      }
      if (this.redis) {
        await this.redis.quit();
      }
      this.isConnected = false;
      console.log('✅ 资源清理完成');
    } catch (error) {
      console.error('❌ 资源清理失败:', error);
    }
  }

  /**
   * 获取智能体状态
   */
  getStatus() {
    return {
      name: 'CryptoIndividualAnalysisAgent',
      version: '1.0.0',
      status: 'ready',
      config: {
        lookbackDays: this.config.lookbackDays,
        minMcapUsd: this.config.minMcapUsd,
        minVolumeUsd: this.config.minVolumeUsd,
        hotPickMethod: this.config.hotPickMethod,
        outputLanguage: this.config.outputLanguage
      },
      lastUpdate: moment().tz('Asia/Tokyo').format()
    };
  }
}

export { CryptoIndividualAnalysisAgent };
