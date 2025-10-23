/**
 * 新浪财经数据源服务
 * 专门处理中国大陆和香港股票数据
 */

import axios from 'axios';
import logger from '../../logger.js';

class SinaFinanceService {
  constructor(market = 'CN') {
    this.market = market.toUpperCase();
    this.baseUrl = 'https://hq.sinajs.cn';
    this.timeout = 8000;
    this.rateLimit = 1000; // 1秒间隔
    this.lastRequestTime = 0;
    
    // 市场特定配置
    this.marketConfig = {
      CN: { 
        prefixMap: {
          'SH': 'sh', // 上海交易所
          'SZ': 'sz'  // 深圳交易所
        },
        currency: 'CNY' 
      },
      HK: { 
        prefix: 'rt_hk',
        currency: 'HKD' 
      }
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
      const formattedSymbol = this.formatSymbol(symbol);
      const url = `${this.baseUrl}/list=${formattedSymbol}`;
      
      logger.info(`📡 [${this.market}] 新浪获取数据: ${formattedSymbol}`);
      
      const response = await axios.get(url, {
        timeout: this.timeout,
        headers: {
          'Referer': 'https://finance.sina.com.cn/',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (response.data) {
        return this.parseSinaResponse(response.data, symbol);
      }
      
      throw new Error('Invalid Sina Finance response');
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 新浪数据获取失败 [${symbol}]:`, error.message);
      throw error;
    }
  }

  /**
   * 格式化股票符号
   */
  formatSymbol(symbol) {
    if (this.market === 'CN') {
      // A股符号格式化
      if (symbol.includes('.')) {
        const [code, exchange] = symbol.split('.');
        const prefix = this.marketConfig.CN.prefixMap[exchange];
        return prefix ? `${prefix}${code}` : symbol;
      }
      
      // 默认处理6位数字代码
      if (/^\d{6}$/.test(symbol)) {
        // 根据代码判断交易所
        const firstDigit = symbol.charAt(0);
        if (['0', '1', '2', '3'].includes(firstDigit)) {
          return `sz${symbol}`; // 深圳
        } else if (['6', '9'].includes(firstDigit)) {
          return `sh${symbol}`; // 上海
        }
      }
      
      return symbol;
      
    } else if (this.market === 'HK') {
      // 港股符号格式化
      if (symbol.includes('.HK')) {
        const code = symbol.replace('.HK', '');
        return `rt_hk${code.padStart(5, '0')}`;
      }
      
      return `rt_hk${symbol.padStart(5, '0')}`;
    }
    
    return symbol;
  }

  /**
   * 解析新浪财经响应
   */
  parseSinaResponse(responseText, originalSymbol) {
    try {
      // 新浪返回的是JavaScript格式的数据
      const match = responseText.match(/="([^"]+)"/);
      if (!match || !match[1]) {
        throw new Error('No data found in response');
      }
      
      const dataStr = match[1];
      const fields = dataStr.split(',');
      
      if (this.market === 'CN') {
        return this.parseCnStockData(fields, originalSymbol);
      } else if (this.market === 'HK') {
        return this.parseHkStockData(fields, originalSymbol);
      }
      
      throw new Error(`Unsupported market: ${this.market}`);
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 新浪数据解析失败:`, error.message);
      throw error;
    }
  }

  /**
   * 解析A股数据
   */
  parseCnStockData(fields, originalSymbol) {
    if (fields.length < 32) {
      throw new Error('Insufficient data fields for CN stock');
    }
    
    const name = fields[0];
    const open = parseFloat(fields[1]);
    const previousClose = parseFloat(fields[2]);
    const currentPrice = parseFloat(fields[3]);
    const high = parseFloat(fields[4]);
    const low = parseFloat(fields[5]);
    const volume = parseInt(fields[8]) * 100; // 新浪返回的是手数，需要乘以100
    const turnover = parseFloat(fields[9]);
    const date = fields[30];
    const time = fields[31];
    
    // 计算变化
    const chgIntradayPct = previousClose ? ((currentPrice - previousClose) / previousClose) * 100 : 0;
    const hiLoRangePct = currentPrice ? ((high - low) / currentPrice) * 100 : 0;
    
    // 构造K线数据 (当日数据)
    const today = new Date(`${date} ${time}`);
    const klines = [{
      tsOpen: today,
      open,
      high,
      low,
      close: currentPrice,
      volume,
      adjClose: currentPrice
    }];

    return {
      symbol: originalSymbol,
      meta: {
        name,
        currentPrice,
        previousClose,
        chgIntradayPct,
        marketCap: null, // 新浪不直接提供市值
        volume,
        dayHigh: high,
        dayLow: low,
        hiLoRangePct,
        currency: 'CNY',
        exchange: originalSymbol.includes('.SZ') ? 'SZSE' : 'SSE',
        turnover
      },
      klines,
      timestamp: new Date(),
      sourceId: 'sina_finance_cn'
    };
  }

  /**
   * 解析港股数据
   */
  parseHkStockData(fields, originalSymbol) {
    if (fields.length < 20) {
      throw new Error('Insufficient data fields for HK stock');
    }
    
    const name = fields[1];
    const open = parseFloat(fields[2]);
    const previousClose = parseFloat(fields[3]);
    const currentPrice = parseFloat(fields[6]);
    const high = parseFloat(fields[4]);
    const low = parseFloat(fields[5]);
    const volume = parseInt(fields[12]);
    const turnover = parseFloat(fields[11]);
    
    // 计算变化
    const chgIntradayPct = previousClose ? ((currentPrice - previousClose) / previousClose) * 100 : 0;
    const hiLoRangePct = currentPrice ? ((high - low) / currentPrice) * 100 : 0;
    
    // 构造K线数据
    const klines = [{
      tsOpen: new Date(),
      open,
      high,
      low,
      close: currentPrice,
      volume,
      adjClose: currentPrice
    }];

    return {
      symbol: originalSymbol,
      meta: {
        name,
        currentPrice,
        previousClose,
        chgIntradayPct,
        marketCap: null,
        volume,
        dayHigh: high,
        dayLow: low,
        hiLoRangePct,
        currency: 'HKD',
        exchange: 'HKEX',
        turnover
      },
      klines,
      timestamp: new Date(),
      sourceId: 'sina_finance_hk'
    };
  }

  /**
   * 批量获取股票数据
   */
  async fetchBatchStockData(symbols, interval = '1d', range = '1d') {
    // 新浪支持批量查询
    const formattedSymbols = symbols.map(s => this.formatSymbol(s));
    const symbolList = formattedSymbols.join(',');
    
    try {
      await this.rateLimit();
      
      const url = `${this.baseUrl}/list=${symbolList}`;
      logger.info(`📡 [${this.market}] 新浪批量获取数据: ${symbols.length} 只股票`);
      
      const response = await axios.get(url, {
        timeout: this.timeout * 2, // 批量请求增加超时时间
        headers: {
          'Referer': 'https://finance.sina.com.cn/',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      return this.parseBatchResponse(response.data, symbols);
      
    } catch (error) {
      logger.error(`❌ [${this.market}] 新浪批量数据获取失败:`, error.message);
      
      // 批量失败时，回退到单个获取
      const results = {};
      for (const symbol of symbols) {
        try {
          const data = await this.fetchStockData(symbol, interval, range);
          results[symbol] = data;
        } catch (singleError) {
          results[symbol] = null;
        }
      }
      return results;
    }
  }

  /**
   * 解析批量响应
   */
  parseBatchResponse(responseText, originalSymbols) {
    const results = {};
    const lines = responseText.split('\n');
    
    for (let i = 0; i < lines.length && i < originalSymbols.length; i++) {
      const line = lines[i].trim();
      if (line) {
        try {
          const data = this.parseSinaResponse(line, originalSymbols[i]);
          results[originalSymbols[i]] = data;
        } catch (error) {
          logger.error(`❌ [${this.market}] 批量解析失败 [${originalSymbols[i]}]:`, error.message);
          results[originalSymbols[i]] = null;
        }
      }
    }
    
    return results;
  }

  /**
   * 获取历史数据 (新浪的历史数据接口较复杂，这里简化处理)
   */
  async fetchHistoricalData(symbol, period = '1y', interval = '1d') {
    // 新浪的历史数据需要特殊处理，这里返回当日数据
    return await this.fetchStockData(symbol, interval, '1d');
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
      const testSymbol = this.market === 'CN' ? '000001.SZ' : '0700.HK';
      await this.fetchStockData(testSymbol, '1d', '1d');
      
      return {
        service: 'Sina Finance',
        market: this.market,
        status: 'healthy',
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      return {
        service: 'Sina Finance',
        market: this.market,
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }
}

export default SinaFinanceService;
