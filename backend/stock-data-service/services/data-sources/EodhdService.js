/**
 * EODHD API数据源服务
 * 支持全球多市场股票数据获取
 */

import axios from 'axios';
import logger from '../../logger.js';

class EodhdService {
  constructor(market = 'US') {
    this.market = market.toUpperCase();
    this.baseUrl = 'https://eodhd.com/api';
    this.apiKey = process.env.EODHD_API_KEY || '68f33dad298029.29751574'; // 使用付费API key
    this.timeout = 15000;
    this.rateLimit = 600; // 600ms间隔，付费版每分钟100次调用
    this.lastRequestTime = 0;
    
    // API调用统计 (付费版每天10万次)
    this.callStats = {
      dailyCount: 0,
      dailyLimit: 100000,
      lastResetDate: new Date().toDateString(),
      marketCounts: {
        US: 0, JP: 0, HK: 0, CN: 0
      }
    };
    
    // 市场交易所映射
    this.exchangeMap = {
      US: ['US', 'NASDAQ', 'NYSE', 'AMEX'],
      JP: ['T', 'JPX'],
      HK: ['HK', 'HKEX'],
      CN: ['SHE', 'SS'] // 深圳(SHE)、上海(SS) - 深圳支持更好
    };
    
    // 默认交易所
    this.defaultExchange = {
      US: 'US',
      JP: 'T',
      HK: 'HK', 
      CN: 'SHE' // 使用SHE作为中国市场默认交易所
    };
  }

  /**
   * 检查并重置每日调用统计
   */
  checkDailyReset() {
    const today = new Date().toDateString();
    if (this.callStats.lastResetDate !== today) {
      this.callStats.dailyCount = 0;
      this.callStats.lastResetDate = today;
      this.callStats.marketCounts = { US: 0, JP: 0, HK: 0, CN: 0 };
      logger.info(`📊 [${this.market}] EODHD API调用统计已重置 - 新的一天开始`);
    }
  }

  /**
   * 记录API调用
   */
  recordApiCall() {
    this.checkDailyReset();
    this.callStats.dailyCount++;
    this.callStats.marketCounts[this.market]++;
    
    // 每1000次调用记录一次统计
    if (this.callStats.dailyCount % 1000 === 0) {
      const remaining = this.callStats.dailyLimit - this.callStats.dailyCount;
      const usagePercent = (this.callStats.dailyCount / this.callStats.dailyLimit * 100).toFixed(1);
      logger.info(`📊 EODHD API使用统计: ${this.callStats.dailyCount}/${this.callStats.dailyLimit} (${usagePercent}%) 剩余: ${remaining}`);
    }
    
    // 接近限制时警告
    if (this.callStats.dailyCount > this.callStats.dailyLimit * 0.9) {
      logger.warn(`⚠️ EODHD API调用接近每日限制: ${this.callStats.dailyCount}/${this.callStats.dailyLimit}`);
    }
  }

  /**
   * 获取API使用统计
   */
  getApiStats() {
    this.checkDailyReset();
    return {
      ...this.callStats,
      usagePercent: (this.callStats.dailyCount / this.callStats.dailyLimit * 100).toFixed(2),
      remaining: this.callStats.dailyLimit - this.callStats.dailyCount
    };
  }

  /**
   * 速率限制控制
   */
  async rateLimitControl() {
    // 检查每日限制
    this.checkDailyReset();
    if (this.callStats.dailyCount >= this.callStats.dailyLimit) {
      throw new Error(`EODHD API每日调用限制已达上限: ${this.callStats.dailyLimit}`);
    }
    
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimit) {
      const waitTime = this.rateLimit - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * 构建API URL
   */
  buildUrl(endpoint, params = {}) {
    const url = new URL(`${this.baseUrl}/${endpoint}`);
    url.searchParams.append('api_token', this.apiKey);
    url.searchParams.append('fmt', 'json');
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        url.searchParams.append(key, value);
      }
    });
    
    return url.toString();
  }

  /**
   * 发送API请求
   */
  async makeRequest(endpoint, params = {}) {
    await this.rateLimitControl();
    
    try {
      const url = this.buildUrl(endpoint, params);
      logger.info(`📡 [${this.market}] EODHD请求: ${endpoint}`);
      
      const response = await axios.get(url, {
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Multi-Market-Stock-Service/1.0'
        }
      });
      
      // 记录成功的API调用
      this.recordApiCall();
      
      return response.data;
      
    } catch (error) {
      logger.error(`❌ [${this.market}] EODHD请求失败 [${endpoint}]:`, error.message);
      // 即使失败也记录调用（因为消耗了配额）
      this.recordApiCall();
      throw error;
    }
  }

  /**
   * 获取实时股票数据
   */
  async fetchRealTimeData(symbol) {
    try {
      const formattedSymbol = this.formatSymbol(symbol);
      const data = await this.makeRequest(`real-time/${formattedSymbol}`);
      
      if (data && data.code) {
        return this.parseRealTimeData(data, symbol);
      }
      
      throw new Error('Invalid real-time data response');
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 实时数据获取失败 [${symbol}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取历史数据 (End of Day)
   */
  async fetchHistoricalData(symbol, period = '1m', interval = 'd') {
    try {
      const formattedSymbol = this.formatSymbol(symbol);
      const params = {
        period: period,
        interval: interval
      };
      
      const data = await this.makeRequest(`eod/${formattedSymbol}`, params);
      
      if (Array.isArray(data) && data.length > 0) {
        return this.parseHistoricalData(data, symbol);
      }
      
      throw new Error('Invalid historical data response');
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 历史数据获取失败 [${symbol}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取日内数据 (当前订阅不支持，返回模拟数据)
   */
  async fetchIntradayData(symbol, interval = '5m') {
    try {
      // 当前订阅级别不支持日内数据，使用历史数据模拟
      logger.warn(`⚠️ [${this.market}] 日内数据不支持，使用历史数据模拟 [${symbol}]`);
      
      // 获取最近的历史数据作为替代
      const historicalData = await this.fetchHistoricalData(symbol, '2d', 'd');
      
      // 将日度数据转换为模拟的日内数据格式
      const mockIntradayData = {
        symbol: symbol,
        meta: historicalData.meta,
        klines: historicalData.klines.map(kline => ({
          ...kline,
          tsOpen: new Date(kline.tsOpen.getTime() + Math.random() * 24 * 60 * 60 * 1000) // 随机时间
        })),
        timestamp: new Date(),
        sourceId: `eodhd_${this.market.toLowerCase()}_mock_intraday`
      };
      
      return mockIntradayData;
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 日内数据模拟失败 [${symbol}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取股票基本信息 (当前订阅不支持，使用搜索API获取基础信息)
   */
  async fetchStockFundamentals(symbol) {
    try {
      // 当前订阅级别不支持基本面数据，使用搜索API获取基础信息
      logger.warn(`⚠️ [${this.market}] 基本面数据不支持，使用搜索API获取基础信息 [${symbol}]`);
      
      const searchData = await this.makeRequest(`search/${symbol.replace(/\.(US|T|HK|SS|SZ)$/, '')}`);
      
      if (Array.isArray(searchData) && searchData.length > 0) {
        const stockInfo = searchData.find(item => 
          item.Code === symbol || 
          item.Code === symbol.replace(/\.(US|T|HK|SS|SZ)$/, '')
        ) || searchData[0];
        
        return {
          symbol: symbol,
          name: stockInfo.Name,
          exchange: stockInfo.Exchange,
          currency: this.getCurrency(),
          country: stockInfo.Country || this.getCountry(),
          sector: null, // 不可用
          industry: null, // 不可用
          marketCap: null, // 不可用
          sharesOutstanding: null, // 不可用
          employees: null, // 不可用
          description: null, // 不可用
          website: null, // 不可用
          sourceId: `eodhd_${this.market.toLowerCase()}_search`
        };
      }
      
      throw new Error('No search results found');
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 基本信息获取失败 [${symbol}]:`, error.message);
      throw error;
    }
  }

  /**
   * 获取交易所股票列表
   */
  async fetchExchangeSymbols(exchange = null) {
    try {
      const targetExchange = exchange || this.defaultExchange[this.market];
      const data = await this.makeRequest(`exchange-symbol-list/${targetExchange}`);
      
      if (Array.isArray(data)) {
        return data.map(item => ({
          symbol: item.Code,
          name: item.Name,
          exchange: item.Exchange,
          type: item.Type,
          country: item.Country
        }));
      }
      
      throw new Error('Invalid exchange symbols response');
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 交易所股票列表获取失败:`, error.message);
      throw error;
    }
  }

  /**
   * 批量获取实时数据
   */
  async fetchBatchRealTimeData(symbols) {
    const results = {};
    
    // EODHD不支持真正的批量请求，这里串行获取
    for (const symbol of symbols) {
      try {
        const data = await this.fetchRealTimeData(symbol);
        results[symbol] = data;
      } catch (error) {
        logger.error(`❌ [${this.market}] 批量实时数据获取失败 [${symbol}]:`, error.message);
        results[symbol] = null;
      }
    }
    
    return results;
  }

  /**
   * 格式化股票符号
   */
  formatSymbol(symbol) {
    const exchange = this.defaultExchange[this.market];
    
    // 如果符号已经包含交易所后缀，直接返回
    if (symbol.includes('.')) {
      return symbol;
    }
    
    // 根据市场添加交易所后缀
    switch (this.market) {
      case 'US':
        return `${symbol}.${exchange}`;
      case 'JP':
        return `${symbol}.${exchange}`;
      case 'HK':
        return `${symbol}.${exchange}`;
      case 'CN':
        // A股特殊处理 - 根据代码判断交易所
        if (this.isShenzhenStock(symbol)) {
          return `${symbol}.SHE`; // 深圳股票使用SHE后缀
        } else if (this.isShanghaiStock(symbol)) {
          return `${symbol}.SS`; // 上海股票使用SS后缀
        } else {
          // 默认使用SHE (深圳市场支持更好)
          return `${symbol}.SHE`;
        }
      default:
        return `${symbol}.${exchange}`;
    }
  }

  /**
   * 判断是否为深圳股票
   */
  isShenzhenStock(symbol) {
    // 深圳主板: 000xxx, 001xxx, 003xxx
    // 中小板: 002xxx
    // 创业板: 300xxx, 301xxx
    return /^(000|001|002|003|300|301)\d{3}$/.test(symbol);
  }

  /**
   * 判断是否为上海股票
   */
  isShanghaiStock(symbol) {
    // 上海主板: 600xxx, 601xxx, 603xxx, 605xxx
    // 科创板: 688xxx
    return /^(600|601|603|605|688)\d{3}$/.test(symbol);
  }

  /**
   * 解析实时数据
   */
  parseRealTimeData(data, originalSymbol) {
    const currentPrice = parseFloat(data.close) || parseFloat(data.price);
    const previousClose = parseFloat(data.previousClose);
    const open = parseFloat(data.open);
    const high = parseFloat(data.high);
    const low = parseFloat(data.low);
    const volume = parseInt(data.volume) || 0;
    
    // 计算变化
    const chgIntradayPct = previousClose ? ((currentPrice - previousClose) / previousClose) * 100 : 0;
    const hiLoRangePct = currentPrice ? ((high - low) / currentPrice) * 100 : 0;
    
    return {
      symbol: originalSymbol,
      meta: {
        currentPrice,
        previousClose,
        chgIntradayPct,
        marketCap: parseFloat(data.marketCap) || null,
        volume,
        dayHigh: high,
        dayLow: low,
        hiLoRangePct,
        currency: this.getCurrency(),
        exchange: data.exchange || this.defaultExchange[this.market],
        timestamp: data.timestamp ? new Date(data.timestamp * 1000) : new Date()
      },
      klines: [{
        tsOpen: new Date(),
        open,
        high,
        low,
        close: currentPrice,
        volume,
        adjClose: currentPrice
      }],
      timestamp: new Date(),
      sourceId: `eodhd_${this.market.toLowerCase()}`
    };
  }

  /**
   * 解析历史数据
   */
  parseHistoricalData(data, originalSymbol) {
    const klines = data.map(item => ({
      tsOpen: new Date(item.date),
      open: parseFloat(item.open),
      high: parseFloat(item.high),
      low: parseFloat(item.low),
      close: parseFloat(item.close),
      volume: parseInt(item.volume) || 0,
      adjClose: parseFloat(item.adjusted_close) || parseFloat(item.close)
    })).filter(k => k.open && k.close);
    
    // 使用最新数据作为当前价格
    const latest = klines[klines.length - 1];
    const previous = klines[klines.length - 2];
    
    const chgIntradayPct = previous ? ((latest.close - previous.close) / previous.close) * 100 : 0;
    const hiLoRangePct = latest.close ? ((latest.high - latest.low) / latest.close) * 100 : 0;
    
    return {
      symbol: originalSymbol,
      meta: {
        currentPrice: latest.close,
        previousClose: previous?.close || latest.close,
        chgIntradayPct,
        marketCap: null,
        volume: latest.volume,
        dayHigh: latest.high,
        dayLow: latest.low,
        hiLoRangePct,
        currency: this.getCurrency(),
        exchange: this.defaultExchange[this.market]
      },
      klines,
      timestamp: new Date(),
      sourceId: `eodhd_${this.market.toLowerCase()}`
    };
  }

  /**
   * 解析日内数据
   */
  parseIntradayData(data, originalSymbol, interval) {
    const klines = data.map(item => ({
      tsOpen: new Date(item.datetime),
      open: parseFloat(item.open),
      high: parseFloat(item.high),
      low: parseFloat(item.low),
      close: parseFloat(item.close),
      volume: parseInt(item.volume) || 0,
      adjClose: parseFloat(item.close)
    })).filter(k => k.open && k.close);
    
    // 使用最新数据作为当前价格
    const latest = klines[klines.length - 1];
    const first = klines[0];
    
    const chgIntradayPct = first ? ((latest.close - first.open) / first.open) * 100 : 0;
    const hiLoRangePct = latest.close ? ((latest.high - latest.low) / latest.close) * 100 : 0;
    
    return {
      symbol: originalSymbol,
      meta: {
        currentPrice: latest.close,
        previousClose: first?.open || latest.close,
        chgIntradayPct,
        marketCap: null,
        volume: latest.volume,
        dayHigh: latest.high,
        dayLow: latest.low,
        hiLoRangePct,
        currency: this.getCurrency(),
        exchange: this.defaultExchange[this.market]
      },
      klines,
      timestamp: new Date(),
      sourceId: `eodhd_${this.market.toLowerCase()}`
    };
  }

  /**
   * 解析基本面数据
   */
  parseFundamentalsData(data, originalSymbol) {
    const general = data.General || {};
    const highlights = data.Highlights || {};
    
    return {
      symbol: originalSymbol,
      name: general.Name,
      exchange: general.Exchange,
      currency: general.CurrencyCode,
      country: general.CountryName,
      sector: general.Sector,
      industry: general.Industry,
      marketCap: parseFloat(highlights.MarketCapitalization) || null,
      sharesOutstanding: parseFloat(highlights.SharesOutstanding) || null,
      employees: parseInt(general.FullTimeEmployees) || null,
      description: general.Description,
      website: general.WebURL,
      sourceId: `eodhd_${this.market.toLowerCase()}`
    };
  }

  /**
   * 获取市场货币
   */
  getCurrency() {
    const currencies = {
      US: 'USD',
      JP: 'JPY',
      HK: 'HKD',
      CN: 'CNY'
    };
    return currencies[this.market] || 'USD';
  }

  /**
   * 获取市场国家
   */
  getCountry() {
    const countries = {
      US: 'United States',
      JP: 'Japan',
      HK: 'Hong Kong',
      CN: 'China'
    };
    return countries[this.market] || 'Unknown';
  }

  /**
   * 获取日期字符串
   */
  getDateString(daysOffset = 0) {
    const date = new Date();
    date.setDate(date.getDate() + daysOffset);
    return date.toISOString().split('T')[0];
  }

  /**
   * 获取Unix时间戳
   */
  getUnixTimestamp(daysOffset = 0) {
    const date = new Date();
    date.setDate(date.getDate() + daysOffset);
    if (daysOffset < 0) {
      // 昨天的开始时间
      date.setHours(0, 0, 0, 0);
    } else {
      // 今天的结束时间
      date.setHours(23, 59, 59, 999);
    }
    return Math.floor(date.getTime() / 1000);
  }

  /**
   * 检查服务状态
   */
  async checkServiceStatus() {
    try {
      // 使用一个通用的股票符号测试连接
      const testSymbol = this.market === 'US' ? 'AAPL' : 
                        this.market === 'JP' ? '7203' :
                        this.market === 'HK' ? '0700' : '000001';
      
      await this.fetchRealTimeData(testSymbol);
      
      return {
        service: 'EODHD',
        market: this.market,
        status: 'healthy',
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      return {
        service: 'EODHD',
        market: this.market,
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }
}

export default EodhdService;
