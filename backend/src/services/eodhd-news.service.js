import axios from 'axios';
import { logger } from '../utils/logger.js';

class EODHDNewsService {
  constructor() {
    this.apiKey = process.env.EODHD_API_KEY;
    this.baseUrl = process.env.EODHD_BASE_URL || 'https://eodhd.com/api';
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        'User-Agent': 'Financial-Insight-JP/1.0'
      }
    });
  }

  /**
   * 获取金融新闻
   * @param {Object} options - 查询选项
   * @param {string} options.s - 股票代码或主题标签 (可选)
   * @param {number} options.limit - 返回结果数量限制 (默认50, 最大1000)
   * @param {number} options.offset - 偏移量 (默认0)
   * @param {string} options.from - 开始日期 (YYYY-MM-DD格式)
   * @param {string} options.to - 结束日期 (YYYY-MM-DD格式)
   * @returns {Promise<Array>} 新闻文章数组
   */
  async getNews(options = {}) {
    try {
      const params = {
        api_token: this.apiKey,
        fmt: 'json',
        limit: options.limit || 50,
        offset: options.offset || 0,
        ...options
      };

      // 移除未定义的参数
      Object.keys(params).forEach(key => {
        if (params[key] === undefined) {
          delete params[key];
        }
      });

      logger.info(`🔍 EODHD API请求参数:`, params);

      const response = await this.client.get('/news', { params });
      
      if (response.data && Array.isArray(response.data)) {
        logger.info(`✅ EODHD API返回 ${response.data.length} 条新闻`);
        return response.data;
      } else {
        logger.warn('⚠️ EODHD API返回数据格式异常:', response.data);
        return [];
      }
    } catch (error) {
      logger.error('❌ EODHD新闻API请求失败:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data
      });
      throw error;
    }
  }

  /**
   * 获取特定股票的新闻
   * @param {string} symbol - 股票代码 (如: AAPL.US, TSLA.US)
   * @param {Object} options - 其他查询选项
   * @returns {Promise<Array>} 新闻文章数组
   */
  async getStockNews(symbol, options = {}) {
    return this.getNews({
      s: symbol,
      ...options
    });
  }

  /**
   * 获取加密货币新闻
   * @param {Object} options - 查询选项
   * @returns {Promise<Array>} 新闻文章数组
   */
  async getCryptoNews(options = {}) {
    return this.getNews({
      s: 'crypto',
      ...options
    });
  }

  /**
   * 获取一般金融新闻
   * @param {Object} options - 查询选项
   * @returns {Promise<Array>} 新闻文章数组
   */
  async getFinancialNews(options = {}) {
    return this.getNews({
      s: 'finance',
      ...options
    });
  }

  /**
   * 转换EODHD新闻格式为系统标准格式
   * @param {Object} eodhdArticle - EODHD新闻文章
   * @param {string} category - 新闻分类
   * @returns {Object} 标准化的新闻文章对象
   */
  transformToStandardFormat(eodhdArticle, category = 'financial-news') {
    try {
      return {
        title: eodhdArticle.title || '',
        content: eodhdArticle.content || eodhdArticle.description || '',
        summary: eodhdArticle.description || eodhdArticle.title || '',
        url: eodhdArticle.link || eodhdArticle.url || '',
        externalId: eodhdArticle.id || `eodhd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        source: 'eodhd-api',
        category: category,
        subcategory: this.determineSubcategory(eodhdArticle, category),
        symbol: this.extractSymbol(eodhdArticle),
        publishedAt: this.parseDate(eodhdArticle.date || eodhdArticle.datetime),
        status: 'published',
        authorId: null,
        metadata: JSON.stringify({
          category: category,
          source: 'EODHD API',
          tags: this.extractTags(eodhdArticle),
          sentiment: eodhdArticle.sentiment || null,
          symbols: eodhdArticle.symbols || []
        })
      };
    } catch (error) {
      logger.error('❌ EODHD新闻格式转换失败:', error);
      throw error;
    }
  }

  /**
   * 确定新闻子分类
   * @param {Object} article - 新闻文章
   * @param {string} category - 主分类
   * @returns {string} 子分类
   */
  determineSubcategory(article, category) {
    const title = (article.title || '').toLowerCase();
    const content = (article.content || article.description || '').toLowerCase();
    const text = `${title} ${content}`;

    if (category === 'crypto-news') {
      if (text.includes('bitcoin') || text.includes('btc')) return 'bitcoin';
      if (text.includes('ethereum') || text.includes('eth')) return 'ethereum';
      if (text.includes('defi')) return 'defi';
      if (text.includes('nft')) return 'nft';
      return '市场动向';
    }

    if (category === 'stock-news') {
      if (text.includes('earnings') || text.includes('财报')) return '财报';
      if (text.includes('merger') || text.includes('acquisition') || text.includes('并购')) return '并购';
      if (text.includes('ipo')) return 'ipo';
      return '市场动向';
    }

    return '市场动向';
  }

  /**
   * 提取股票代码
   * @param {Object} article - 新闻文章
   * @returns {string} 股票代码
   */
  extractSymbol(article) {
    if (article.symbols && article.symbols.length > 0) {
      return article.symbols[0];
    }
    
    // 从标题或内容中提取股票代码的简单逻辑
    const text = `${article.title || ''} ${article.content || article.description || ''}`;
    const symbolMatch = text.match(/\b([A-Z]{1,5})\.(US|NASDAQ|NYSE)\b/);
    if (symbolMatch) {
      return symbolMatch[1];
    }

    return 'GENERAL';
  }

  /**
   * 提取标签
   * @param {Object} article - 新闻文章
   * @returns {Array} 标签数组
   */
  extractTags(article) {
    const tags = [];
    const text = `${article.title || ''} ${article.content || article.description || ''}`.toLowerCase();

    // 基础金融标签
    if (text.includes('stock') || text.includes('股票')) tags.push('股票');
    if (text.includes('crypto') || text.includes('bitcoin') || text.includes('加密')) tags.push('加密货币');
    if (text.includes('market') || text.includes('市场')) tags.push('市场分析');
    if (text.includes('earnings') || text.includes('财报')) tags.push('财报');
    if (text.includes('fed') || text.includes('央行')) tags.push('货币政策');

    return tags.length > 0 ? tags : ['金融新闻'];
  }

  /**
   * 解析日期
   * @param {string} dateString - 日期字符串
   * @returns {Date} 日期对象
   */
  parseDate(dateString) {
    if (!dateString) return new Date();
    
    try {
      const date = new Date(dateString);
      return isNaN(date.getTime()) ? new Date() : date;
    } catch (error) {
      logger.warn('⚠️ 日期解析失败，使用当前时间:', dateString);
      return new Date();
    }
  }

  /**
   * 测试API连接
   * @returns {Promise<boolean>} 连接是否成功
   */
  async testConnection() {
    try {
      const news = await this.getNews({ limit: 1 });
      logger.info('✅ EODHD API连接测试成功');
      return true;
    } catch (error) {
      logger.error('❌ EODHD API连接测试失败:', error.message);
      return false;
    }
  }
}

export { EODHDNewsService };
export default EODHDNewsService;