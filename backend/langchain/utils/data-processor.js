/**
 * 数据处理工具
 * 用于处理和分析各种金融数据
 */

class DataProcessor {
  /**
   * 处理市场数据
   * @param {object} rawData - 原始市场数据
   * @param {string} type - 数据类型 (crypto/stock)
   * @returns {object} 处理后的数据
   */
  static processMarketData(rawData, type = 'crypto') {
    const processed = {
      timestamp: new Date().toISOString(),
      type,
      price: this.normalizePrice(rawData.price),
      change24h: this.normalizeChange(rawData.change24h),
      changePercent: this.normalizePercent(rawData.changePercent),
      volume: this.normalizeVolume(rawData.volume),
      marketCap: this.normalizeMarketCap(rawData.marketCap)
    };

    // 添加类型特定字段
    if (type === 'crypto') {
      processed.symbol = rawData.symbol;
      processed.name = rawData.name;
    } else if (type === 'stock') {
      processed.symbol = rawData.symbol;
      processed.companyName = rawData.companyName;
      processed.sector = rawData.sector;
    }

    return processed;
  }

  /**
   * 处理技术指标
   * @param {object} indicators - 技术指标数据
   * @returns {object} 标准化的技术指标
   */
  static processTechnicalIndicators(indicators) {
    const processed = {};

    // RSI
    if (indicators.rsi) {
      processed.rsi = {
        value: this.normalizeRSI(indicators.rsi),
        signal: this.getRSISignal(indicators.rsi)
      };
    }

    // MACD
    if (indicators.macd) {
      processed.macd = {
        value: indicators.macd,
        signal: this.getMACDSignal(indicators.macd)
      };
    }

    // 移动平均线
    if (indicators.movingAverages) {
      processed.movingAverages = this.processMovingAverages(indicators.movingAverages);
    }

    // 布林带
    if (indicators.bollingerBands) {
      processed.bollingerBands = this.processBollingerBands(indicators.bollingerBands);
    }

    // 支撑位和阻力位
    if (indicators.support || indicators.resistance) {
      processed.levels = {
        support: indicators.support,
        resistance: indicators.resistance
      };
    }

    return processed;
  }

  /**
   * 处理新闻数据
   * @param {object} newsData - 新闻数据
   * @returns {object} 处理后的新闻数据
   */
  static processNewsData(newsData) {
    return {
      title: this.cleanText(newsData.title),
      content: this.cleanText(newsData.content),
      summary: this.generateSummary(newsData.content),
      publishedAt: this.normalizeDate(newsData.publishedAt),
      source: newsData.source,
      url: newsData.url,
      sentiment: this.analyzeSentiment(newsData.content),
      keywords: this.extractKeywords(newsData.content),
      category: this.categorizeNews(newsData)
    };
  }

  /**
   * 标准化价格
   */
  static normalizePrice(price) {
    if (!price) return null;
    return parseFloat(price);
  }

  /**
   * 标准化变化值
   */
  static normalizeChange(change) {
    if (!change) return null;
    return parseFloat(change);
  }

  /**
   * 标准化百分比
   */
  static normalizePercent(percent) {
    if (!percent) return null;
    return parseFloat(percent);
  }

  /**
   * 标准化交易量
   */
  static normalizeVolume(volume) {
    if (!volume) return null;
    return parseFloat(volume);
  }

  /**
   * 标准化市值
   */
  static normalizeMarketCap(marketCap) {
    if (!marketCap) return null;
    return parseFloat(marketCap);
  }

  /**
   * 标准化RSI
   */
  static normalizeRSI(rsi) {
    const value = parseFloat(rsi);
    return Math.max(0, Math.min(100, value));
  }

  /**
   * 获取RSI信号
   */
  static getRSISignal(rsi) {
    const value = parseFloat(rsi);
    if (value > 70) return 'overbought';
    if (value < 30) return 'oversold';
    return 'neutral';
  }

  /**
   * 获取MACD信号
   */
  static getMACDSignal(macd) {
    if (typeof macd === 'string') {
      const lower = macd.toLowerCase();
      if (lower.includes('bullish')) return 'bullish';
      if (lower.includes('bearish')) return 'bearish';
      return 'neutral';
    }
    return 'neutral';
  }

  /**
   * 处理移动平均线
   */
  static processMovingAverages(ma) {
    const processed = {};
    
    Object.keys(ma).forEach(key => {
      processed[key] = parseFloat(ma[key]);
    });

    return processed;
  }

  /**
   * 处理布林带
   */
  static processBollingerBands(bb) {
    return {
      upper: parseFloat(bb.upper),
      middle: parseFloat(bb.middle),
      lower: parseFloat(bb.lower)
    };
  }

  /**
   * 清理文本
   */
  static cleanText(text) {
    if (!text) return '';
    return text.trim().replace(/\s+/g, ' ');
  }

  /**
   * 生成摘要
   */
  static generateSummary(content, maxLength = 200) {
    if (!content) return '';
    return content.length > maxLength 
      ? content.substring(0, maxLength) + '...'
      : content;
  }

  /**
   * 标准化日期
   */
  static normalizeDate(date) {
    if (!date) return new Date().toISOString();
    return new Date(date).toISOString();
  }

  /**
   * 分析情感
   */
  static analyzeSentiment(text) {
    if (!text) return 'neutral';
    
    const positiveWords = ['上涨', '利好', '突破', '增长', '盈利', '收益', '买入', '推荐'];
    const negativeWords = ['下跌', '利空', '风险', '亏损', '卖出', '警告', '危机'];
    
    const lowerText = text.toLowerCase();
    
    const positiveCount = positiveWords.filter(word => lowerText.includes(word)).length;
    const negativeCount = negativeWords.filter(word => lowerText.includes(word)).length;
    
    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  /**
   * 提取关键词
   */
  static extractKeywords(text, maxKeywords = 10) {
    if (!text) return [];
    
    // 简单的关键词提取逻辑
    const words = text.toLowerCase().split(/\s+/);
    const stopWords = ['的', '了', '在', '是', '和', '与', '或', '但', '因为', '所以'];
    
    const filteredWords = words.filter(word => 
      word.length > 1 && 
      !stopWords.includes(word) &&
      /[\u4e00-\u9fa5]/.test(word) // 只保留中文词
    );
    
    const wordCount = {};
    filteredWords.forEach(word => {
      wordCount[word] = (wordCount[word] || 0) + 1;
    });
    
    return Object.entries(wordCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, maxKeywords)
      .map(([word]) => word);
  }

  /**
   * 新闻分类
   */
  static categorizeNews(newsData) {
    const text = (newsData.title + ' ' + newsData.content).toLowerCase();
    
    if (text.includes('财报') || text.includes('收益') || text.includes('业绩')) {
      return 'earnings';
    }
    if (text.includes('政策') || text.includes('监管') || text.includes('法规')) {
      return 'policy';
    }
    if (text.includes('技术') || text.includes('升级') || text.includes('更新')) {
      return 'technology';
    }
    if (text.includes('合作') || text.includes('并购') || text.includes('收购')) {
      return 'partnership';
    }
    
    return 'general';
  }

  /**
   * 计算置信度
   */
  static calculateConfidence(data, type) {
    let confidence = 50; // 基础置信度
    
    // 基于数据完整性
    const dataCompleteness = this.calculateDataCompleteness(data);
    confidence += dataCompleteness * 0.3;
    
    // 基于数据一致性
    const dataConsistency = this.calculateDataConsistency(data);
    confidence += dataConsistency * 0.2;
    
    return Math.min(100, Math.max(0, confidence));
  }

  /**
   * 计算数据完整性
   */
  static calculateDataCompleteness(data) {
    const requiredFields = ['price', 'volume'];
    const optionalFields = ['marketCap', 'technicalIndicators'];
    
    let score = 0;
    requiredFields.forEach(field => {
      if (data[field]) score += 50;
    });
    
    optionalFields.forEach(field => {
      if (data[field]) score += 12.5;
    });
    
    return score;
  }

  /**
   * 计算数据一致性
   */
  static calculateDataConsistency(data) {
    // 简单的数据一致性检查
    let score = 50;
    
    if (data.price && data.change24h && data.changePercent) {
      const expectedChange = (data.changePercent / 100) * data.price;
      const actualChange = Math.abs(data.change24h);
      const diff = Math.abs(expectedChange - actualChange) / actualChange;
      
      if (diff < 0.1) score += 30;
      else if (diff < 0.2) score += 20;
      else if (diff < 0.3) score += 10;
    }
    
    return score;
  }
}

module.exports = { DataProcessor };
