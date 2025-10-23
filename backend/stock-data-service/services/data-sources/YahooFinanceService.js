/**
 * Yahoo Finance 数据源服务
 * 支持多市场数据获取
 */

import axios from 'axios';
import logger from '../../logger.js';

class YahooFinanceService {
  constructor(market = 'US') {
    this.market = market.toUpperCase();
    this.baseUrl = 'https://query1.finance.yahoo.com/v8/finance/chart';
    this.timeout = 10000;
    this.rateLimit = 2000; // 2秒间隔
    this.lastRequestTime = 0;
    
    // 市场特定配置
    this.marketConfig = {
      US: { suffix: '', currency: 'USD' },
      JP: { suffix: '.T', currency: 'JPY' },
      HK: { suffix: '.HK', currency: 'HKD' },
      CN: { suffix: '.SS', currency: 'CNY' } // 上海交易所，深圳用.SZ
    };
  }

  /**
   * 速率限制控制
   */
  async rateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimit) {
      const waitTime = this.rateLimit - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * 获取股票数据
   */
  async fetchStockData(symbol, interval = '1d', range = '1d') {
    await this.rateLimit();
    
    try {
      // 处理不同市场的符号格式
      const formattedSymbol = this.formatSymbol(symbol);
      
      const url = `${this.baseUrl}/${formattedSymbol}`;
      const params = {
        interval,
        range,
        includePrePost: true,
        events: 'div,splits'
      };
      
      logger.info(`📡 [${this.market}] Yahoo获取数据: ${formattedSymbol} [${interval}/${range}]`);
      
      const response = await axios.get(url, {
        params,
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (response.data?.chart?.result?.[0]) {
        return this.parseYahooResponse(response.data.chart.result[0], symbol);
      }
      
      throw new Error('Invalid Yahoo Finance response structure');
      
    } catch (error) {
      logger.error(`❌ [${this.market}] Yahoo数据获取失败 [${symbol}]:`, error.message);
      throw error;
    }
  }

  /**
   * 格式化股票符号
   */
  formatSymbol(symbol) {
    const config = this.marketConfig[this.market];
    if (!config) {
      return symbol;
    }
    
    // 如果符号已经包含后缀，直接返回
    if (symbol.includes('.')) {
      return symbol;
    }
    
    // 添加市场后缀
    return symbol + config.suffix;
  }

  /**
   * 解析Yahoo Finance响应
   */
  parseYahooResponse(result, originalSymbol) {
    const meta = result.meta;
    const quote = result.indicators?.quote?.[0];
    const adjclose = result.indicators?.adjclose?.[0];
    
    if (!quote || !meta) {
      throw new Error('Missing quote or meta data');
    }

    const timestamps = result.timestamp || [];
    const opens = quote.open || [];
    const highs = quote.high || [];
    const lows = quote.low || [];
    const closes = quote.close || [];
    const volumes = quote.volume || [];
    const adjCloses = adjclose?.adjclose || closes;

    // 当前价格数据
    const currentPrice = meta.regularMarketPrice || closes[closes.length - 1];
    const previousClose = meta.previousClose;
    const marketCap = meta.marketCap;
    const volume = meta.regularMarketVolume || volumes[volumes.length - 1];
    
    // 计算变化
    const chgIntradayPct = previousClose ? ((currentPrice - previousClose) / previousClose) * 100 : 0;
    const dayHigh = meta.regularMarketDayHigh;
    const dayLow = meta.regularMarketDayLow;
    const hiLoRangePct = dayHigh && dayLow ? ((dayHigh - dayLow) / currentPrice) * 100 : 0;

    // K线数据
    const klines = timestamps.map((timestamp, index) => ({
      tsOpen: new Date(timestamp * 1000),
      open: opens[index],
      high: highs[index],
      low: lows[index],
      close: closes[index],
      volume: volumes[index],
      adjClose: adjCloses[index]
    })).filter(k => k.open !== null && k.close !== null);

    return {
      symbol: originalSymbol,
      meta: {
        currentPrice,
        previousClose,
        chgIntradayPct,
        marketCap,
        volume,
        dayHigh,
        dayLow,
        hiLoRangePct,
        currency: meta.currency || this.marketConfig[this.market]?.currency || 'USD',
        exchange: meta.exchangeName,
        sharesOutstanding: meta.sharesOutstanding
      },
      klines,
      timestamp: new Date(),
      sourceId: `yahoo_finance_${this.market.toLowerCase()}`
    };
  }

  /**
   * 批量获取股票数据 (Yahoo Finance不支持真正的批量，这里是串行获取)
   */
  async fetchBatchStockData(symbols, interval = '1d', range = '1d') {
    const results = {};
    
    for (const symbol of symbols) {
      try {
        const data = await this.fetchStockData(symbol, interval, range);
        if (data) {
          results[symbol] = data;
        }
      } catch (error) {
        logger.error(`❌ [${this.market}] 批量获取失败 [${symbol}]:`, error.message);
        results[symbol] = null;
      }
    }
    
    return results;
  }

  /**
   * 获取历史数据
   */
  async fetchHistoricalData(symbol, period = '1y', interval = '1d') {
    return await this.fetchStockData(symbol, interval, period);
  }

  /**
   * 获取实时报价
   */
  async fetchQuote(symbol) {
    return await this.fetchStockData(symbol, '1m', '1d');
  }

  /**
   * 检查服务状态
   */
  async checkServiceStatus() {
    try {
      // 使用一个通用的股票符号测试连接
      const testSymbol = this.market === 'US' ? 'AAPL' : 
                        this.market === 'JP' ? '7203.T' :
                        this.market === 'HK' ? '0700.HK' : '000001.SS';
      
      await this.fetchStockData(testSymbol, '1d', '1d');
      
      return {
        service: 'Yahoo Finance',
        market: this.market,
        status: 'healthy',
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      return {
        service: 'Yahoo Finance',
        market: this.market,
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }
}

export default YahooFinanceService;
