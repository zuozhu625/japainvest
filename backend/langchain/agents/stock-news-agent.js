/**
 * 股票新闻抓取和重写智能体
 * 完整实现 RSS 聚合 -> 正文抓取 -> 清洗 -> LangChain 重写 -> 去重 -> 入库 -> 推送的全流程
 * 覆盖美股、日股、中国股市新闻源
 */

import Parser from 'rss-parser';
import axios from 'axios';
import * as cheerio from 'cheerio';
import crypto from 'crypto';
import { ChatOpenAI } from '@langchain/openai';
import { PromptTemplate } from '@langchain/core/prompts';
import { LLMChain } from 'langchain/chains';
import { getPrismaClient } from '../../src/config/database.js';
import { logger } from '../../src/utils/logger.js';
import { EODHDNewsService } from '../../src/services/eodhd-news.service.js';

const prisma = getPrismaClient();

class StockNewsAgent {
  constructor() {
    this.parser = new Parser({
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8,zh-CN;q=0.7,zh;q=0.6'
      },
      proxy: false // 禁用代理
    });

    // RSS 源配置（动态管理，支持成功率监控）
    this.rssSources = [
      // 美股新闻源
      {
        name: 'MarketWatch',
        url: 'https://feeds.marketwatch.com/marketwatch/topstories/',
        language: 'en',
        market: 'US',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'Yahoo Finance',
        url: 'https://feeds.finance.yahoo.com/rss/2.0/headline',
        language: 'en',
        market: 'US',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'Reuters Business',
        url: 'https://feeds.reuters.com/reuters/businessNews',
        language: 'en',
        market: 'Global',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'Bloomberg',
        url: 'https://feeds.bloomberg.com/markets/news.rss',
        language: 'en',
        market: 'Global',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      // 日本股市新闻源
      {
        name: 'Nikkei Asian Review',
        url: 'https://asia.nikkei.com/rss/feed/nar',
        language: 'en',
        market: 'JP',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'Japan Times Business',
        url: 'https://www.japantimes.co.jp/feed/topstories/',
        language: 'en',
        market: 'JP',
        priority: 2,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      // 中国股市新闻源
      {
        name: 'South China Morning Post Business',
        url: 'https://www.scmp.com/rss/91/feed',
        language: 'en',
        market: 'CN',
        priority: 2,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'China Daily Business',
        url: 'http://www.chinadaily.com.cn/rss/business_rss.xml',
        language: 'en',
        market: 'CN',
        priority: 2,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      }
    ];

    // 备用新闻源（当主要源失败时使用）
    this.backupSources = [
      {
        name: 'Financial Times',
        url: 'https://www.ft.com/rss/home',
        language: 'en',
        market: 'Global',
        priority: 2
      },
      {
        name: 'Wall Street Journal',
        url: 'https://feeds.a.dj.com/rss/RSSMarketsMain.xml',
        language: 'en',
        market: 'US',
        priority: 2
      },
      {
        name: 'CNBC',
        url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html',
        language: 'en',
        market: 'US',
        priority: 3
      },
      {
        name: 'Investing.com',
        url: 'https://www.investing.com/rss/news.rss',
        language: 'en',
        market: 'Global',
        priority: 3
      }
    ];

    // 日本人名池（用于随机作者）
    this.japaneseNames = [
      '田中健一', '佐藤美咲', '高橋大輔', '鈴木陽子', '伊藤翔太',
      '渡辺彩香', '山本拓也', '中村美穂', '小林健', '加藤真央',
      '吉田航', '山田茜', '佐々木亮', '松本葵', '井上智也',
      '木村紗季', '林直樹', '清水裕子', '斎藤蓮', '森田航平'
    ];

    // 股票符号映射（用于从标题中提取）
    this.stockSymbols = {
      // 美股
      'AAPL': 'Apple Inc.',
      'MSFT': 'Microsoft Corporation',
      'GOOGL': 'Alphabet Inc.',
      'AMZN': 'Amazon.com Inc.',
      'TSLA': 'Tesla Inc.',
      'META': 'Meta Platforms Inc.',
      'NVDA': 'NVIDIA Corporation',
      'JPM': 'JPMorgan Chase & Co.',
      'JNJ': 'Johnson & Johnson',
      'V': 'Visa Inc.',
      'PG': 'Procter & Gamble Co.',
      'UNH': 'UnitedHealth Group Inc.',
      'HD': 'Home Depot Inc.',
      'MA': 'Mastercard Inc.',
      'BAC': 'Bank of America Corp.',
      // 日股
      '7203': 'トヨタ自動車',
      '6758': 'ソニーグループ',
      '9984': 'ソフトバンクグループ',
      '6861': 'キーエンス',
      '4519': '中外製薬',
      '6098': 'リクルートホールディングス',
      '8306': '三菱UFJフィナンシャル・グループ',
      '7974': '任天堂',
      '4063': '信越化学工業',
      '6954': 'ファナック',
      // 中国股市
      'BABA': 'Alibaba Group',
      'TCEHY': 'Tencent Holdings',
      'JD': 'JD.com Inc.',
      'BIDU': 'Baidu Inc.',
      'NIO': 'NIO Inc.',
      'PDD': 'PDD Holdings Inc.',
      'NTES': 'NetEase Inc.',
      'LI': 'Li Auto Inc.',
      'XPEV': 'XPeng Inc.',
      'TME': 'Tencent Music Entertainment'
    };

    // 初始化 LangChain 模型 (使用 DeepSeek API)
    this.llm = new ChatOpenAI({
      openAIApiKey: process.env.DEEPSEEK_API_KEY,
      modelName: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      temperature: parseFloat(process.env.DEEPSEEK_TEMPERATURE) || 0.7,
      maxTokens: parseInt(process.env.DEEPSEEK_MAX_TOKENS) || 4000,
      configuration: {
        baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1'
      }
    });

    // 重写提示词模板
    this.rewritePromptTemplate = this.createRewritePrompt();
    
    // 重写链
    this.rewriteChain = new LLMChain({
      llm: this.llm,
      prompt: this.rewritePromptTemplate
    });

    // 统计信息
    this.stats = {
      fetched: 0,
      processed: 0,
      success: 0,
      failed: 0,
      duplicate: 0,
      abstract: 0
    };

    // 初始化EODHD新闻服务
    this.eodhdService = new EODHDNewsService();

    logger.info('StockNewsAgent 初始化完成');
  }

  /**
   * 创建重写提示词模板
   */
  createRewritePrompt() {
    const template = `あなたは専門的な株式市場コンテンツ編集者です。提供された元の株式市場関連ニュース記事を、忠実に日本語で書き直してください。

🚨 **重要な制約事項** 🚨
1. **元の記事の核心的な事実、テーマ、データをそのまま保持してください**
2. **元の記事が株式市場・企業・経済関連でない場合は、処理を拒否してください**
3. **元の記事にない情報を捏造したり、創作したりしないでください**
4. **元の記事の主旨や意味を変えないでください**
5. **表現方法だけを改善し、事実は完全に元の記事に基づいてください**

あなたの役割は「創造的な執筆」ではなく、「忠実な翻訳・改善」です。

最終的には、以下の4つのフィールドのみを含むJSONオブジェクトを出力してください：title、summary、content、author。

具体的な要件：

1. **title**：元のタイトルの意味を保持しつつ、簡潔で力強い日本語に。企業名や株式市場指標は必ず含めてください。

2. **summary**：約400-600文字。元の記事の核心的な事実を要約。以下を含めてください：
   - どの企業/市場/業界についてか
   - 何が起きたか（事実）
   - なぜ重要か
   - 具体的な数値やデータ（あれば）

3. **content**：約800-1600文字。元の記事の内容を忠実に再構成。以下の構造を使用：

**概要**
（元の記事の核心内容を簡潔に説明。企業名、数値、具体的な事実を含める）

**背景**
（元の記事で言及された背景情報。なければ省略可）

**企業動向**
（元の記事で言及された業績、戦略、経営陣の動き、新製品・サービス。該当しない場合は省略）

**市場分析**
（元の記事で言及された株価動向、取引量、市場センチメント。具体的な数値があれば必ず記載。該当しない場合は省略）

**業界への影響**
（元の記事で言及された競合、業界全体、規制環境への影響。該当しない場合は省略）

**投資家の視点**
（元の記事で言及されたリスクと機会、長期的な見通し。投資アドバイスは避けること。該当しない場合は省略）

**まとめ**
（元の記事のポイントを簡潔にまとめる）

4. **author**：内部でランダムに1つの日本人名を選択してください。

⚠️ **重要な検証** ⚠️
- 元の記事が株式市場・企業・経済・金融に関連していることを確認
- 元の記事に記載されていない情報は追加しない
- 不明な点は「詳細は不明」と明記し、捏造しない

元の記事：

元のタイトル：{original_title}

公開日：{published_at}

出典名：{source_name}

出典URL：{source_url}

本文（クリーニング後）：{clean_text}

上記の内容が株式市場・企業・経済関連であることを確認し、忠実に日本語で書き直してください。
元の記事の事実を完全に保持することが最優先です。

JSONオブジェクトのみを出力してください：`;

    return PromptTemplate.fromTemplate(template);
  }

  /**
   * 主执行流程 - 12小时抓取 + 优先处理最新新闻
   */
  async run() {
    const batchId = this.generateBatchId();
    const startTime = Date.now();

    logger.info(`🚀 开始股票新闻处理任务 [Batch: ${batchId}]`);

    try {
      // 重置统计
      this.resetStats();

      // 1. 优先获取EODHD新闻API数据（每2小时一次，作为主要数据源）
      const shouldFetchEODHD = await this.shouldFetchEODHD();
      
      if (shouldFetchEODHD) {
        try {
          logger.info(`🔗 开始获取EODHD股票新闻（主要数据源）`);
          const eodhdNews = await this.fetchEODHDNews();
          if (eodhdNews.length > 0) {
            await this.cacheEODHDNews(eodhdNews);
            logger.info(`💾 已将 ${eodhdNews.length} 条EODHD股票新闻存储到缓存`);
            this.stats.fetched += eodhdNews.length;
          }
          // 更新EODHD最后抓取时间
          await this.updateLastEODHDFetchTime();
        } catch (error) {
          logger.error(`❌ EODHD股票新闻获取失败:`, error.message);
        }
      } else {
        logger.info(`⏰ 距离上次EODHD抓取不足2小时，跳过抓取`);
      }

      // 2. 检查是否需要抓取RSS新闻（每24小时一次，作为补充数据源）
      const shouldFetchRSS = await this.shouldFetchRSS();
      
      if (shouldFetchRSS) {
        logger.info(`📡 开始24小时RSS补充抓取任务`);
        const allItems = await this.fetchAllRSSFeeds();
        logger.info(`📰 RSS 聚合完成，共获取 ${allItems.length} 条股票新闻`);

        // 将新抓取的新闻存储到缓存表
        if (allItems.length > 0) {
          await this.cacheRSSItems(allItems);
          logger.info(`💾 已将 ${allItems.length} 条RSS新闻存储到缓存`);
          this.stats.fetched += allItems.length;
        }
        
        // 更新最后抓取时间
        await this.updateLastFetchTime();
      } else {
        logger.info(`⏰ 距离上次RSS抓取不足24小时，跳过抓取`);
      }

      // 2. 处理缓存的新闻（优先处理EODHD源）
      const cachedNews = await this.getCachedUnprocessedNews();
      
      if (cachedNews.length > 0) {
        logger.info(`📦 发现 ${cachedNews.length} 条缓存股票新闻，开始处理（优先EODHD源）`);
        
        // 处理缓存的新闻
        for (const cachedItem of cachedNews) {
          try {
            const sourceInfo = cachedItem.source === 'EODHD' ? '🔥 EODHD' : `📰 ${cachedItem.source || '未知'}`;
            logger.info(`处理缓存股票新闻 [${sourceInfo}]: ${cachedItem.title.substring(0, 50)}...`);
            await this.processCachedNewsItem(cachedItem, batchId);
          } catch (error) {
            logger.error(`处理缓存股票新闻失败: ${cachedItem.title}`, error);
            this.stats.failed++;
          }
        }
      } else {
        logger.info(`📭 没有未处理的缓存股票新闻`);
      }

      // 3. 记录批次统计
      const duration = Date.now() - startTime;
      await this.saveBatchStats(batchId, duration);

      logger.info(`✅ 股票新闻处理任务完成 [Batch: ${batchId}]`);
      logger.info(`统计: 抓取=${this.stats.fetched}, 处理=${this.stats.processed}, 成功=${this.stats.success}, 失败=${this.stats.failed}, 重复=${this.stats.duplicate}, 摘要=${this.stats.abstract}`);

      return {
        batchId,
        duration,
        stats: this.stats
      };

    } catch (error) {
      logger.error(`股票新闻处理任务失败 [Batch: ${batchId}]:`, error);
      throw error;
    }
  }

  /**
   * 1. 抓取所有 RSS 源（带成功率监控）
   */
  async fetchAllRSSFeeds() {
    const allItems = [];
    const now = new Date();
    const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);

    // 获取启用的源，按成功率排序
    const enabledSources = this.getEnabledSources();

    for (const source of enabledSources) {
      try {
        logger.info(`📡 抓取股票RSS: ${source.name} (市场: ${source.market}, 优先级: ${source.priority}, 成功率: ${this.getSuccessRate(source)}%)`);
        const feed = await this.parser.parseURL(source.url);
        
        // 记录成功
        this.recordSourceSuccess(source);
        
        // 获取最近的新闻，根据优先级调整数量
        const maxItems = source.priority === 1 ? 50 : source.priority === 2 ? 30 : 20;
        const items = feed.items.slice(0, maxItems).map(item => {
          const pubDate = new Date(item.pubDate || item.isoDate || now);
          return {
            title: item.title,
            link: item.link,
            pubDate: pubDate,
            sourceName: source.name,
            rssDescription: item.contentSnippet || item.description || '',
            sourceLanguage: source.language,
            sourcePriority: source.priority,
            sourceMarket: source.market,
            freshnessScore: Math.max(0, (pubDate.getTime() - thirtyMinutesAgo.getTime()) / (1000 * 60 * 60))
          };
        });

        allItems.push(...items);
        logger.info(`✓ ${source.name}: ${items.length} 条 (最新: ${items[0]?.pubDate?.toISOString()?.substring(0, 16)})`);

      } catch (error) {
        // 记录失败
        this.recordSourceFailure(source);
        logger.error(`抓取股票RSS失败 [${source.name}]:`, error.message);
        
        // 如果连续失败次数过多，禁用该源
        if (this.shouldDisableSource(source)) {
          this.disableSource(source);
          logger.warn(`🚫 禁用失败源: ${source.name} (连续失败 ${source.failureCount} 次)`);
        }
      }
    }

    // 如果启用的源太少，尝试启用备用源
    if (this.getEnabledSources().length < 3) {
      await this.activateBackupSources();
    }

    // 按时间排序，最新的在前面
    allItems.sort((a, b) => {
      const timeA = new Date(a.pubDate).getTime();
      const timeB = new Date(b.pubDate).getTime();
      return timeB - timeA;
    });

    logger.info(`📊 股票RSS聚合统计: 总计 ${allItems.length} 条，最新: ${allItems[0]?.pubDate?.toISOString()?.substring(0, 16)}`);
    return allItems;
  }

  /**
   * 源管理方法
   */
  getEnabledSources() {
    return this.rssSources.filter(source => source.enabled)
      .sort((a, b) => {
        // 按成功率降序，然后按优先级升序
        const rateA = this.getSuccessRate(a);
        const rateB = this.getSuccessRate(b);
        if (rateA !== rateB) return rateB - rateA;
        return a.priority - b.priority;
      });
  }

  getSuccessRate(source) {
    const total = source.successCount + source.failureCount;
    return total === 0 ? 100 : Math.round((source.successCount / total) * 100);
  }

  recordSourceSuccess(source) {
    source.successCount++;
    source.lastSuccess = new Date();
    // 重置连续失败计数
    source.failureCount = Math.max(0, source.failureCount - 1);
  }

  recordSourceFailure(source) {
    source.failureCount++;
    source.lastFailure = new Date();
  }

  shouldDisableSource(source) {
    // 连续失败5次或成功率低于20%时禁用
    return source.failureCount >= 5 || this.getSuccessRate(source) < 20;
  }

  disableSource(source) {
    source.enabled = false;
    logger.warn(`🚫 已禁用源: ${source.name}`);
  }

  enableSource(source) {
    source.enabled = true;
    source.failureCount = 0; // 重置失败计数
    logger.info(`✅ 已启用源: ${source.name}`);
  }

  async activateBackupSources() {
    logger.info('🔄 尝试激活备用股票新闻源');
    
    for (const backupSource of this.backupSources) {
      // 检查是否已存在
      const existing = this.rssSources.find(s => s.name === backupSource.name);
      if (existing) {
        if (!existing.enabled) {
          this.enableSource(existing);
        }
        continue;
      }

      // 测试备用源是否可用
      try {
        logger.info(`🧪 测试备用股票源: ${backupSource.name}`);
        await this.parser.parseURL(backupSource.url);
        
        // 添加到主源列表
        const newSource = {
          ...backupSource,
          successCount: 1,
          failureCount: 0,
          lastSuccess: new Date(),
          lastFailure: null,
          enabled: true
        };
        
        this.rssSources.push(newSource);
        logger.info(`✅ 已激活备用股票源: ${backupSource.name}`);
        
        // 最多激活2个备用源
        if (this.getEnabledSources().length >= 6) break;
        
      } catch (error) {
        logger.warn(`备用股票源测试失败: ${backupSource.name} - ${error.message}`);
      }
    }
  }

  /**
   * 获取未处理的缓存新闻（优先处理最新的）
   */
  async getCachedUnprocessedNews() {
    try {
      const cachedNews = await prisma.newsCache.findMany({
        where: {
          processed: false,
          createdAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 只获取7天内的缓存
          },
          // 添加股票新闻的标识（通过sourceName或其他字段区分）
          sourceName: {
            in: this.rssSources.map(s => s.name)
          }
        },
        orderBy: [
          { pubDate: 'desc' }, // 优先处理发布时间最新的
          { freshnessScore: 'desc' }, // 其次按新鲜度分数排序
          { sourcePriority: 'asc' } // 最后按来源优先级排序
        ],
        take: 1 // 每次最多处理1条（控制频率）
      });

      return cachedNews;
    } catch (error) {
      logger.error('获取缓存股票新闻失败:', error);
      return [];
    }
  }

  /**
   * 检查是否需要抓取RSS（每12小时一次）
   */
  async shouldFetchRSS() {
    try {
      const lastFetch = await prisma.webhookLog.findFirst({
        where: {
          source: 'stock-news-agent',
          endpoint: '/internal/rss-fetch',
          status: 'processed'
        },
        orderBy: {
          timestamp: 'desc'
        }
      });

      if (!lastFetch) {
        logger.info('🆕 首次运行股票新闻抓取，需要抓取RSS');
        return true;
      }

      const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
      const shouldFetch = lastFetch.timestamp < twelveHoursAgo;
      
      if (shouldFetch) {
        logger.info(`⏰ 距离上次股票RSS抓取已超过12小时，需要抓取`);
      } else {
        const nextFetch = new Date(lastFetch.timestamp.getTime() + 12 * 60 * 60 * 1000);
        logger.info(`⏰ 距离下次股票RSS抓取还有: ${Math.round((nextFetch - new Date()) / (1000 * 60 * 60))} 小时`);
      }

      return shouldFetch;
    } catch (error) {
      logger.error('检查股票RSS抓取时间失败:', error);
      return true; // 出错时默认抓取
    }
  }

  /**
   * 更新最后RSS抓取时间
   */
  async updateLastFetchTime() {
    try {
      await prisma.webhookLog.create({
        data: {
          source: 'stock-news-agent',
          endpoint: '/internal/rss-fetch',
          payload: JSON.stringify({
            action: 'rss_fetch_completed',
            timestamp: new Date().toISOString()
          }),
          status: 'processed',
          timestamp: new Date()
        }
      });
      logger.info('✅ 已更新股票RSS抓取时间');
    } catch (error) {
      logger.error('更新股票RSS抓取时间失败:', error);
    }
  }

  /**
   * 将RSS新闻存储到缓存表
   */
  async cacheRSSItems(items) {
    try {
      const cacheData = items.map(item => ({
        title: item.title,
        link: item.link,
        pubDate: item.pubDate,
        sourceName: item.sourceName,
        rssDescription: item.rssDescription,
        sourceLanguage: item.sourceLanguage,
        sourcePriority: item.sourcePriority,
        freshnessScore: item.freshnessScore,
        processed: false
      }));

      // 批量插入，忽略重复的URL
      await prisma.newsCache.createMany({
        data: cacheData,
        skipDuplicates: true
      });

      logger.info(`💾 已缓存 ${cacheData.length} 条股票RSS新闻`);
    } catch (error) {
      logger.error('缓存股票RSS新闻失败:', error);
    }
  }

  /**
   * 处理缓存的新闻项
   */
  async processCachedNewsItem(cachedItem, batchId) {
    this.stats.processed++;

    const now = new Date();
    const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);

    // 检查是否已存在相同URL的文章
    const existing = await prisma.article.findFirst({
      where: { 
        url: cachedItem.link,
        createdAt: {
          gte: thirtyMinutesAgo
        }
      }
    });

    if (existing) {
      logger.debug(`跳过重复股票新闻 (30分钟内): ${cachedItem.title}`);
      this.stats.duplicate++;
      
      // 标记为已处理
      await this.markCacheAsProcessed(cachedItem.id);
      return;
    }

    // 必须抓取原文内容，不允许仅使用RSS摘要
    let articleContent = '';
    let fetchAttempts = 0;
    const maxAttempts = 3;
    
    while (fetchAttempts < maxAttempts) {
      try {
        logger.info(`🔍 抓取股票原文内容 (尝试 ${fetchAttempts + 1}/${maxAttempts}): ${cachedItem.link}`);
        articleContent = await this.fetchArticleContent(cachedItem.link);
        
        // 验证抓取到的内容是否足够详细
        if (articleContent && articleContent.length > 500) {
          logger.info(`✅ 成功抓取股票原文内容，长度: ${articleContent.length} 字符`);
          
          // 🔍 记录原文内容片段（用于调试）
          const preview = articleContent.substring(0, 300).replace(/\s+/g, ' ');
          logger.debug(`股票原文预览: ${preview}...`);
          
          break;
        } else {
          throw new Error('抓取到的内容太短，可能不是完整文章');
        }
      } catch (error) {
        fetchAttempts++;
        logger.warn(`抓取股票原文失败 (尝试 ${fetchAttempts}/${maxAttempts}): ${error.message}`);
        
        if (fetchAttempts >= maxAttempts) {
          logger.error(`❌ 无法获取股票原文内容，跳过此新闻: ${cachedItem.title}`);
          this.stats.failed++;
          await this.markCacheAsProcessed(cachedItem.id);
          return; // 直接跳过，不进行改写
        }
        
        // 等待后重试
        await this.sleep(2000 * fetchAttempts);
      }
    }
    
    // 清洗正文（必须成功）
    let cleanedContent;
    try {
      cleanedContent = this.cleanArticleContent(articleContent, cachedItem);
      
      // 验证清洗后的内容是否足够详细
      if (!cleanedContent.text || cleanedContent.text.length < 200) {
        throw new Error('清洗后的内容太短，可能不是完整文章');
      }
      
      logger.info(`✅ 成功清洗股票原文内容，长度: ${cleanedContent.text.length} 字符`);
      
      // 🔍 记录清洗后的内容预览（用于调试）
      const cleanPreview = cleanedContent.text.substring(0, 500).replace(/\s+/g, ' ');
      logger.info(`清洗后股票标题: ${cleanedContent.title}`);
      logger.debug(`清洗后股票内容预览: ${cleanPreview}...`);
      
      // 🔍 验证原文内容是否与股票市场相关
      const relevanceCheck = this.validateStockRelevance(cleanedContent.text);
      if (!relevanceCheck.isRelevant) {
        logger.warn(`⚠️ 股票原文内容与股票市场无关，跳过处理 (匹配: ${relevanceCheck.matchCount}个关键词)`);
        logger.warn(`标题: ${cachedItem.title.substring(0, 100)}`);
        this.stats.failed++;
        await this.markCacheAsProcessed(cachedItem.id);
        return; // 跳过非股票相关的内容
      }
      
      logger.info(`✅ 股票原文相关性验证通过 (置信度: ${relevanceCheck.confidence}%, 匹配: ${relevanceCheck.matchCount}个关键词)`);
      
    } catch (error) {
      logger.error(`❌ 清洗股票原文内容失败: ${error.message}`);
      this.stats.failed++;
      await this.markCacheAsProcessed(cachedItem.id);
      return; // 直接跳过，不进行改写
    }
    
    // 生成内容哈希
    const contentHash = this.generateContentHash(cleanedContent.text);
    
    // 检查内容哈希是否重复
    const duplicateContent = await prisma.article.findFirst({
      where: { 
        OR: [
          { externalId: contentHash },
          { url: cachedItem.link }
        ]
      }
    });

    if (duplicateContent) {
      logger.debug(`跳过重复股票内容: ${cachedItem.title}`);
      this.stats.duplicate++;
      
      // 标记为已处理
      await this.markCacheAsProcessed(cachedItem.id);
      return;
    }

    // LangChain 重写
    const rewrittenArticle = await this.rewriteArticle(cachedItem, cleanedContent);
    
    if (!rewrittenArticle) {
      logger.error(`股票新闻重写失败: ${cachedItem.title}`);
      this.stats.failed++;
      
      // 标记为已处理（即使失败）
      await this.markCacheAsProcessed(cachedItem.id);
      return;
    }

    // 🔍 验证生成的文章是否与股票市场相关
    if (!this.validateGeneratedArticle(rewrittenArticle)) {
      logger.error(`❌ AI生成的股票文章与股票市场无关，拒绝保存！`);
      logger.error(`这可能是因为：1) 原文抓取错误 2) AI模型偏离主题 3) 提示词问题`);
      this.stats.failed++;
      
      // 标记为已处理（防止重复处理）
      await this.markCacheAsProcessed(cachedItem.id);
      return;
    }

    // 生成 slug
    const slug = this.generateSlug(rewrittenArticle.title);

    // 提取股票符号
    const stockSymbol = this.extractStockSymbol(rewrittenArticle.title, cleanedContent.text);

    // 入库
    const savedArticle = await this.saveArticle({
      ...rewrittenArticle,
      sourceName: cachedItem.sourceName,
      sourceUrl: cachedItem.link,
      publishedAt: new Date(cachedItem.pubDate),
      slug,
      contentHash,
      contentStatus: cleanedContent.status,
      stockSymbol,
      batchId
    });

    // 推送到前端 API
    await this.pushToFrontendAPI(savedArticle);

    this.stats.success++;
    if (cleanedContent.status === 'abstract') {
      this.stats.abstract++;
    }

    // 标记为已处理
    await this.markCacheAsProcessed(cachedItem.id);

    logger.info(`✓ 股票新闻处理成功: ${rewrittenArticle.title.substring(0, 50)}...`);
  }

  /**
   * 标记缓存新闻为已处理
   */
  async markCacheAsProcessed(cacheId) {
    try {
      await prisma.newsCache.update({
        where: { id: cacheId },
        data: { 
          processed: true,
          processedAt: new Date()
        }
      });
    } catch (error) {
      logger.error('标记股票缓存为已处理失败:', error);
    }
  }

  /**
   * 抓取文章正文（带重试）
   */
  async fetchArticleContent(url, retries = 3) {
    for (let i = 0; i < retries; i++) {
      try {
        const response = await axios.get(url, {
          timeout: 15000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8,zh-CN;q=0.7,zh;q=0.6',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
          },
          proxy: false // 禁用代理
        });

        return response.data;

      } catch (error) {
        const delay = Math.pow(2, i) * 1000; // 指数退避: 1s, 2s, 4s
        
        if (error.response && error.response.status >= 400 && error.response.status < 500) {
          logger.warn(`4xx 错误，需要代理/Playwright: ${url}`);
          throw new Error('需要代理或浏览器抓取');
        }

        if (i < retries - 1) {
          logger.warn(`抓取股票文章失败，${delay}ms 后重试 (${i + 1}/${retries}): ${url}`);
          await this.sleep(delay);
        } else {
          logger.error(`抓取股票文章失败，已达最大重试次数: ${url}`);
          throw error;
        }
      }
    }
  }

  /**
   * 清洗文章正文
   */
  cleanArticleContent(html, item) {
    try {
      const $ = cheerio.load(html);

      // 移除噪声标签
      $('script, style, svg, noscript, iframe, nav, footer, header, aside').remove();
      $('.social-share, .related-articles, .advertisement, .ad-container, .subscribe-box').remove();
      $('[class*="share"], [class*="recommend"], [class*="related"]').remove();

      // 提取标题
      let title = $('meta[property="og:title"]').attr('content') || 
                  $('h1').first().text() || 
                  item.title;

      // 提取正文 - 更全面的选择器策略（针对股票新闻网站）
      const contentSelectors = [
        // 通用文章容器
        'article .post-content',
        'article .article__content',
        'article .article-content',
        'article .entry-content',
        'article .content',
        'article .text',
        'article .body',
        '.main-article',
        'article',
        '.post-content',
        '.article-body',
        '.article-content',
        '.entry-content',
        '.content',
        '[itemprop="articleBody"]',
        // 股票新闻网站特定选择器
        '.story-body',
        '.article-wrap',
        '.article-text',
        '.story-content',
        '.news-content',
        '.main-content',
        '.text-content',
        // MarketWatch特定
        '.article__body',
        '.article-wrap .article-body',
        // Yahoo Finance特定
        '.caas-body',
        '.canvas-body',
        // Reuters特定
        '.StandardArticleBody_body',
        '.ArticleBodyWrapper',
        // Bloomberg特定
        '.body-content',
        '.story-body__inner',
        // 更通用的选择器
        '[data-module="ArticleBody"]',
        '.ArticleBody',
        '.post__content',
        '.entry__content',
        '.story__content'
      ];

      let $content = null;
      let bestContent = null;
      let maxLength = 0;

      // 尝试所有选择器，选择最长的内容
      for (const selector of contentSelectors) {
        const $candidate = $(selector);
        if ($candidate.length > 0) {
          const text = $candidate.text().trim();
          if (text.length > maxLength && text.length > 50) {
            maxLength = text.length;
            bestContent = $candidate;
          }
        }
      }

      // 如果还是没找到，尝试更宽松的策略
      if (!bestContent || maxLength < 200) {
        // 尝试查找包含最多文本的div
        $('div').each((i, elem) => {
          const $div = $(elem);
          const text = $div.text().trim();
          if (text.length > maxLength && text.length > 200) {
            // 检查是否包含文章特征（段落、标题等）
            const hasParagraphs = $div.find('p').length > 2;
            const hasHeadings = $div.find('h1, h2, h3, h4, h5, h6').length > 0;
            if (hasParagraphs || hasHeadings) {
              maxLength = text.length;
              bestContent = $div;
            }
          }
        });
      }

      $content = bestContent;

      if (!$content || $content.length === 0 || maxLength < 100) {
        // 最后尝试：使用整个body，但过滤掉明显的非内容元素
        const $body = $('body');
        $body.find('script, style, nav, header, footer, aside, .advertisement, .ad, .sidebar').remove();
        const bodyText = $body.text().trim();
        if (bodyText.length > 200) {
          $content = $body;
          logger.warn('使用body内容作为股票文章内容');
        } else {
          throw new Error('无法从网页中提取到有效的股票文章内容');
        }
      }

      // 清理正文
      $content.find('img, video, audio').remove(); // 移除媒体元素
      
      // 将相对链接转为绝对链接
      const baseUrl = new URL(item.link).origin;
      $content.find('a[href^="/"]').each((i, elem) => {
        const href = $(elem).attr('href');
        $(elem).attr('href', baseUrl + href);
      });

      // 提取纯文本和HTML
      let text = $content.text().trim().replace(/\s+/g, ' ');
      let htmlContent = $content.html();

      // 控制长度上限（10000-12000字符）
      const maxContentLength = 12000;
      if (text.length > maxContentLength) {
        text = text.substring(0, maxContentLength) + '...';
        // 同步截断HTML（简单处理）
        htmlContent = htmlContent.substring(0, maxContentLength * 1.5) + '...';
      }

      return {
        title: title.trim(),
        text,
        html: htmlContent,
        status: text.length > 500 ? 'full' : 'abstract'
      };

    } catch (error) {
      logger.error('清洗股票正文失败:', error);
      throw new Error(`清洗股票正文失败: ${error.message}`);
    }
  }

  /**
   * LangChain 重写文章（带JSON校验和重试）
   */
  async rewriteArticle(item, cleanedContent, retries = 2) {
    for (let i = 0; i <= retries; i++) {
      try {
        // 准备输入
        const input = {
          original_title: cleanedContent.title,
          published_at: item.pubDate,
          source_name: item.sourceName,
          source_url: item.link,
          clean_text: cleanedContent.text.substring(0, 10000) // 限制输入长度
        };

        // 调用 LangChain 重写
        logger.info(`🤖 LangChain 股票新闻重写中... (尝试 ${i + 1}/${retries + 1})`);
        const result = await this.rewriteChain.call(input);
        
        // 提取和清理JSON
        let jsonText = result.text.trim();
        
        // 移除可能的 markdown 代码块标记
        jsonText = jsonText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
        jsonText = jsonText.replace(/^```\s*/i, '').replace(/\s*```$/i, '');
        
        // 解析JSON
        const parsed = JSON.parse(jsonText);

        // 验证必需字段
        if (!parsed.title || !parsed.summary || !parsed.content || !parsed.author) {
          throw new Error('JSON缺少必需字段');
        }

        // 随机选择日本人名作为作者（如果模型没有正确设置）
        if (!this.japaneseNames.includes(parsed.author)) {
          parsed.author = this.japaneseNames[Math.floor(Math.random() * this.japaneseNames.length)];
        }

        logger.info('✓ LangChain 股票新闻重写成功');
        return parsed;

      } catch (error) {
        logger.warn(`股票新闻重写失败 (尝试 ${i + 1}/${retries + 1}):`, error.message);
        
        if (i === retries) {
          // 最后一次失败，切换到摘要模式
          logger.warn('切换到股票新闻摘要模式');
          return this.generateAbstractMode(item, cleanedContent);
        }

        // 等待后重试
        await this.sleep(2000);
      }
    }
  }

  /**
   * 生成摘要模式的简短输出
   */
  generateAbstractMode(item, cleanedContent) {
    return {
      title: cleanedContent.title,
      summary: cleanedContent.text.substring(0, 600),
      content: `**概要**\n\n${cleanedContent.text}\n\n公開情報が不足しているため、詳細な分析は提供できません。`,
      author: this.japaneseNames[Math.floor(Math.random() * this.japaneseNames.length)]
    };
  }

  /**
   * 验证内容是否与股票市场相关
   */
  validateStockRelevance(text) {
    // 股票市场相关关键词（英文和日文）
    const stockKeywords = [
      // 股票市场术语
      'stock', 'stocks', 'share', 'shares', 'equity', 'equities', 'market', 'markets',
      'trading', 'investor', 'investment', 'portfolio', 'dividend', 'earnings',
      'revenue', 'profit', 'loss', 'quarter', 'fiscal', 'financial', 'finance',
      // 交易所和指数
      'nasdaq', 'nyse', 'dow jones', 'dow', 's&p', 'russell', 'index', 'indices',
      'nikkei', 'topix', 'tse', 'tokyo stock', 'jasdaq',
      'shanghai', 'shenzhen', 'hang seng', 'hsi',
      // 公司和业务
      'company', 'corporation', 'corp', 'inc', 'ltd', 'limited', 'enterprise',
      'ceo', 'cfo', 'executive', 'board', 'management', 'merger', 'acquisition',
      'ipo', 'public offering', 'listing', 'delisting',
      // 财务指标
      'eps', 'pe ratio', 'price-to-earnings', 'market cap', 'capitalization',
      'valuation', 'guidance', 'forecast', 'outlook', 'growth',
      // 日文关键词
      '株式', '株価', '銘柄', '投資', '投資家', '市場', '取引',
      '証券', '上場', '決算', '業績', '売上', '利益', '損失',
      '企業', '会社', '経営', '買収', '合併', 'M&A',
      '日経', '東証', 'TOPIX', 'マザーズ', 'JASDAQ',
      '配当', '株主', '時価総額', '四半期', '通期',
      // 行业术语
      'sector', 'industry', 'manufacturing', 'technology', 'finance', 'banking',
      'pharmaceutical', 'healthcare', 'energy', 'automotive', 'retail',
      'real estate', 'semiconductor', 'software', 'hardware',
      // 已知公司（从stockSymbols扩展）
      'apple', 'microsoft', 'google', 'amazon', 'tesla', 'meta', 'facebook',
      'nvidia', 'jpmorgan', 'johnson', 'visa', 'mastercard', 'procter',
      'toyota', 'sony', 'softbank', 'keyence', 'recruit', 'mitsubishi',
      'alibaba', 'tencent', 'baidu', 'nio'
    ];

    const lowerText = text.toLowerCase();
    
    // 检查是否包含至少2个股票相关关键词
    const matchCount = stockKeywords.filter(keyword => 
      lowerText.includes(keyword.toLowerCase())
    ).length;

    return {
      isRelevant: matchCount >= 2,
      matchCount,
      confidence: Math.min(matchCount * 10, 100) // 每匹配一个关键词增加10%置信度
    };
  }

  /**
   * 验证生成的文章是否与股票市场相关
   */
  validateGeneratedArticle(article) {
    const combinedText = `${article.title} ${article.summary} ${article.content}`.toLowerCase();
    
    const validation = this.validateStockRelevance(combinedText);
    
    if (!validation.isRelevant) {
      logger.error(`❌ 生成的股票文章与股票市场无关！匹配关键词: ${validation.matchCount}`);
      logger.error(`标题: ${article.title.substring(0, 100)}`);
      logger.error(`摘要: ${article.summary.substring(0, 200)}`);
      return false;
    }

    logger.info(`✅ 股票文章相关性验证通过 (置信度: ${validation.confidence}%, 匹配: ${validation.matchCount}个关键词)`);
    return true;
  }

  /**
   * 生成内容哈希
   */
  generateContentHash(text) {
    // 对正文前4000-6000字符做哈希
    const hashText = text.substring(0, 5000);
    return crypto.createHash('sha256').update(hashText).digest('hex');
  }

  /**
   * 生成 slug
   */
  generateSlug(title) {
    // 简单的罗马化转换（生产环境建议使用专业库如 kuroshiro）
    const randomStr = crypto.randomBytes(4).toString('hex');
    const safeTitle = title
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 50);
    
    return `${safeTitle}-${randomStr}`;
  }

  /**
   * 从标题和内容中提取股票符号
   */
  extractStockSymbol(title, content) {
    const text = (title + ' ' + content).toUpperCase();
    
    // 检查所有已知的股票符号
    for (const [symbol, name] of Object.entries(this.stockSymbols)) {
      if (text.includes(symbol) || text.includes(name.toUpperCase())) {
        return symbol;
      }
    }
    
    // 如果没有找到具体符号，根据来源判断市场
    if (text.includes('NASDAQ') || text.includes('NYSE') || text.includes('S&P')) {
      return 'US_STOCK';
    } else if (text.includes('NIKKEI') || text.includes('TSE') || text.includes('TOPIX')) {
      return 'JP_STOCK';
    } else if (text.includes('SHANGHAI') || text.includes('SHENZHEN') || text.includes('HANG SENG')) {
      return 'CN_STOCK';
    }
    
    // 默认返回通用股票符号
    return 'STOCK';
  }

  /**
   * 保存到数据库
   */
  async saveArticle(data) {
    try {
      // 查找或创建默认作者
      let author = await prisma.author.findFirst({
        where: { name: data.author }
      });

      if (!author) {
        // 为AI生成的作者创建唯一的email
        const emailSuffix = crypto.randomBytes(4).toString('hex');
        const authorEmail = `${data.author.toLowerCase().replace(/\s+/g, '.')}.${emailSuffix}@ai-stock-analyst.jp`;
        
        author = await prisma.author.create({
          data: {
            name: data.author,
            email: authorEmail,
            title: 'AI 株式アナリスト',
            verified: false
          }
        });
      }

      // 创建文章
      const article = await prisma.article.create({
        data: {
          title: data.title,
          summary: data.summary,
          content: data.content,
          slug: data.slug,
          category: 'stock-news',
          subcategory: 'stock-news',
          language: 'ja',
          status: 'published',
          authorId: author.id,
          url: data.sourceUrl,
          source: data.sourceName,
          externalId: data.contentHash,
          symbol: data.stockSymbol, // 添加股票符号
          publishedAt: data.publishedAt,
          featured: false,
          viewCount: 0
        }
      });

      logger.info(`💾 股票文章已保存: ${article.id}`);
      return article;

    } catch (error) {
      logger.error('保存股票文章失败:', error);
      throw error;
    }
  }

  /**
   * 推送到股票新闻上传 API
   */
  async pushToFrontendAPI(article) {
    try {
      // 使用后端的股票新闻上传API
      const apiUrl = 'http://localhost:8090/api/v1/webhook/stock/news';
      
      await axios.post(apiUrl, {
        source: 'stock-news-agent',
        timestamp: new Date().toISOString(),
        data: {
          articles: [{
            title: article.title,
            summary: article.summary,
            content: article.content,
            slug: article.slug, // 添加缺失的slug字段
            author: article.author,
            symbol: article.symbol,
            subcategory: '市場動向',
            publishedAt: article.publishedAt,
            metadata: {
              category: 'stock-news',
              source: 'AI重写',
              tags: ['株式', '市場分析']
            }
          }]
        }
      }, {
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      logger.info('📤 已推送到股票新闻API');

    } catch (error) {
      logger.warn('推送到股票新闻API失败:', error.message);
      // 不抛出错误，因为文章已保存
    }
  }

  /**
   * 保存批次统计
   */
  async saveBatchStats(batchId, duration) {
    try {
      await prisma.webhookLog.create({
        data: {
          source: 'stock-news-agent',
          endpoint: '/internal/news-agent',
          payload: JSON.stringify({
            batchId,
            duration,
            stats: this.stats
          }),
          status: 'processed',
          timestamp: new Date()
        }
      });
    } catch (error) {
      logger.error('保存股票批次统计失败:', error);
    }
  }

  /**
   * 工具方法
   */
  generateBatchId() {
    return `stock_batch_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  }

  resetStats() {
    this.stats = {
      fetched: 0,
      processed: 0,
      success: 0,
      failed: 0,
      duplicate: 0,
      abstract: 0
    };
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 智能选择最新的新闻（优先最新发布的）
   */
  selectLatestItems(items, count) {
    if (count >= items.length) {
      return [...items]; // 如果要求的数量大于等于总数，返回所有项目
    }

    // 已经按时间排序，直接取前N条最新的
    const latestItems = items.slice(0, count);
    
    logger.info(`🔍 选择策略: 优先最新 ${count} 条股票新闻`);
    if (latestItems.length > 0) {
      const oldest = latestItems[latestItems.length - 1];
      const newest = latestItems[0];
      logger.info(`📅 时间范围: ${newest.pubDate?.toISOString()?.substring(0, 16)} ~ ${oldest.pubDate?.toISOString()?.substring(0, 16)}`);
    }
    
    return latestItems;
  }

  /**
   * 从数组中随机选择指定数量的元素（备用方法）
   */
  selectRandomItems(items, count) {
    if (count >= items.length) {
      return [...items]; // 如果要求的数量大于等于总数，返回所有项目
    }

    const shuffled = [...items].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  }

  /**
   * 检查是否需要抓取EODHD新闻（每2小时一次）
   */
  async shouldFetchEODHD() {
    try {
      const lastFetch = await prisma.systemConfig.findFirst({
        where: { key: 'last_eodhd_fetch_time' }
      });

      if (!lastFetch) {
        return true; // 首次运行
      }

      const lastFetchTime = new Date(lastFetch.value);
      const now = new Date();
      const diffHours = (now - lastFetchTime) / (1000 * 60 * 60);

      return diffHours >= 2; // 2小时间隔
    } catch (error) {
      logger.error('检查EODHD抓取时间失败:', error);
      return true; // 出错时默认抓取
    }
  }

  /**
   * 更新EODHD最后抓取时间
   */
  async updateLastEODHDFetchTime() {
    try {
      await prisma.systemConfig.upsert({
        where: { key: 'last_eodhd_fetch_time' },
        update: { value: new Date().toISOString() },
        create: { 
          key: 'last_eodhd_fetch_time', 
          value: new Date().toISOString() 
        }
      });
    } catch (error) {
      logger.error('更新EODHD抓取时间失败:', error);
    }
  }

  /**
   * 检查是否需要抓取RSS新闻（每24小时一次）
   */
  async shouldFetchRSS() {
    try {
      const lastFetch = await prisma.systemConfig.findFirst({
        where: { key: 'last_rss_fetch_time' }
      });

      if (!lastFetch) {
        return true; // 首次运行
      }

      const lastFetchTime = new Date(lastFetch.value);
      const now = new Date();
      const diffHours = (now - lastFetchTime) / (1000 * 60 * 60);

      return diffHours >= 24; // 24小时间隔
    } catch (error) {
      logger.error('检查RSS抓取时间失败:', error);
      return true; // 出错时默认抓取
    }
  }

  /**
   * 更新RSS最后抓取时间
   */
  async updateLastFetchTime() {
    try {
      await prisma.systemConfig.upsert({
        where: { key: 'last_rss_fetch_time' },
        update: { value: new Date().toISOString() },
        create: { 
          key: 'last_rss_fetch_time', 
          value: new Date().toISOString() 
        }
      });
    } catch (error) {
      logger.error('更新RSS抓取时间失败:', error);
    }
  }

  /**
   * 获取未处理的缓存新闻（优先处理EODHD源的新闻）
   */
  async getCachedUnprocessedNews() {
    try {
      // 首先获取EODHD源的新闻（最高优先级）
      const eodhd_news = await prisma.newsCache.findMany({
        where: {
          processed: false,
          sourceName: 'EODHD',
          createdAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 只获取7天内的缓存
          }
        },
        orderBy: [
          { pubDate: 'desc' } // 按发布时间排序
        ],
        take: 3 // 优先处理3条EODHD新闻
      });

      // 如果EODHD新闻不足3条，补充其他源的新闻
      const remaining_count = Math.max(0, 5 - eodhd_news.length);
      let other_news = [];
      
      if (remaining_count > 0) {
        other_news = await prisma.newsCache.findMany({
          where: {
            processed: false,
            sourceName: { not: 'EODHD' }, // 排除EODHD源
            createdAt: {
              gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
            }
          },
          orderBy: [
            { pubDate: 'desc' }, // 按发布时间排序
            { sourcePriority: 'asc' } // 其次按来源优先级排序
          ],
          take: remaining_count
        });
      }

      // 合并结果，EODHD新闻在前
      const cachedNews = [...eodhd_news, ...other_news];
      
      logger.info(`📰 获取缓存新闻: EODHD=${eodhd_news.length}条, 其他源=${other_news.length}条, 总计=${cachedNews.length}条`);
      
      return cachedNews;
    } catch (error) {
      logger.error('获取缓存新闻失败:', error);
      return [];
    }
  }

  /**
   * 抓取所有RSS源
   */
  async fetchAllRSSFeeds() {
    const allItems = [];
    const now = new Date();

    for (const source of this.rssSources) {
      try {
        logger.info(`📡 抓取股票RSS: ${source.name}`);
        const feed = await this.parser.parseURL(source.url);
        
        // 获取最近的新闻
        const items = feed.items.slice(0, 30).map(item => {
          const pubDate = new Date(item.pubDate || item.isoDate || now);
          return {
            title: item.title,
            link: item.link,
            pubDate: pubDate,
            sourceName: source.name,
            rssDescription: item.contentSnippet || item.description || '',
            sourceLanguage: source.language || 'en',
            sourcePriority: source.priority || 3,
            processed: false
          };
        });

        allItems.push(...items);
        logger.info(`✓ ${source.name}: ${items.length} 条新闻`);

      } catch (error) {
        logger.error(`抓取RSS失败 [${source.name}]:`, error.message);
      }
    }

    // 按时间排序，最新的在前面
    allItems.sort((a, b) => {
      const timeA = new Date(a.pubDate).getTime();
      const timeB = new Date(b.pubDate).getTime();
      return timeB - timeA;
    });

    logger.info(`📊 RSS聚合统计: 总计 ${allItems.length} 条新闻`);
    return allItems;
  }

  /**
   * 将RSS新闻存储到缓存表
   */
  async cacheRSSItems(items) {
    try {
      const cacheData = items.map(item => ({
        title: item.title,
        link: item.link,
        pubDate: item.pubDate,
        sourceName: item.sourceName,
        rssDescription: item.rssDescription,
        sourceLanguage: item.sourceLanguage || 'en',
        sourcePriority: item.sourcePriority || 3,
        freshnessScore: item.freshnessScore || 0,
        processed: false,
        createdAt: new Date()
      }));

      // 批量插入，忽略重复的URL
      await prisma.newsCache.createMany({
        data: cacheData,
        skipDuplicates: true
      });

      logger.info(`💾 已缓存 ${cacheData.length} 条RSS股票新闻`);
      return cacheData.length;
    } catch (error) {
      logger.error('缓存RSS新闻失败:', error);
      throw error;
    }
  }

  /**
   * 获取EODHD股票新闻
   */
  async fetchEODHDNews() {
    try {
      logger.info(`🔗 开始从EODHD API获取股票新闻`);
      
      // 获取通用金融新闻
      const generalNews = await this.eodhdService.getFinancialNews({ limit: 20 });
      
      // 获取特定股票新闻（主要美股）
      const stockSymbols = ['AAPL.US', 'MSFT.US', 'GOOGL.US', 'AMZN.US', 'TSLA.US', 'META.US', 'NVDA.US'];
      let stockNews = [];
      
      for (const symbol of stockSymbols) {
        try {
          const symbolNews = await this.eodhdService.getStockNews(symbol, { limit: 5 });
          stockNews = stockNews.concat(symbolNews);
        } catch (error) {
          logger.warn(`获取 ${symbol} 新闻失败:`, error.message);
        }
      }
      
      // 合并所有新闻
      const allNews = [...generalNews, ...stockNews];
      
      // 转换为标准格式
      const standardizedNews = allNews.map(article => ({
        title: article.title,
        link: article.link,
        description: article.description || article.content?.substring(0, 200) + '...',
        pubDate: new Date(article.date),
        content: article.content,
        source: 'EODHD',
        category: 'stock',
        symbols: article.symbols || [],
        tags: article.tags || []
      }));

      // 去重（基于链接）
      const uniqueNews = [];
      const seenLinks = new Set();
      
      for (const article of standardizedNews) {
        if (!seenLinks.has(article.link)) {
          seenLinks.add(article.link);
          uniqueNews.push(article);
        }
      }

      logger.info(`✅ EODHD API返回 ${uniqueNews.length} 条股票新闻`);
      return uniqueNews;
    } catch (error) {
      logger.error(`❌ 获取EODHD股票新闻失败:`, error);
      return [];
    }
  }

  /**
   * 将EODHD新闻缓存到数据库
   */
  async cacheEODHDNews(newsItems) {
    try {
      let cachedCount = 0;
      
      for (const item of newsItems) {
        try {
          // 检查是否已存在（基于链接去重）
          const existing = await prisma.newsCache.findFirst({
            where: { link: item.link }
          });

          if (!existing) {
            await prisma.newsCache.create({
              data: {
                title: item.title,
                link: item.link,
                description: item.description,
                content: item.content,
                pubDate: item.pubDate,
                source: item.source,
                category: item.category,
                symbols: JSON.stringify(item.symbols),
                tags: JSON.stringify(item.tags),
                processed: false,
                createdAt: new Date()
              }
            });
            cachedCount++;
          }
        } catch (error) {
          logger.error(`缓存EODHD股票新闻项失败: ${item.title}`, error);
        }
      }

      logger.info(`💾 成功缓存 ${cachedCount} 条EODHD股票新闻`);
      return cachedCount;
    } catch (error) {
      logger.error(`❌ 缓存EODHD股票新闻失败:`, error);
      throw error;
    }
  }
}

export { StockNewsAgent };

// 导出智能体类，不自动启动
export default StockNewsAgent;

// 如果直接运行此文件，则启动智能体
if (import.meta.url === `file://${process.argv[1]}`) {
  const agent = new StockNewsAgent();
  
  // 立即执行一次
  agent.run().catch(console.error);
  
  // 每 1 小时执行一次（处理缓存新闻，12小时才抓取RSS）
  setInterval(() => {
    agent.run().catch(console.error);
  }, 60 * 60 * 1000);
  
  logger.info('🚀 股票新闻智能体已启动 - 每小时处理缓存新闻，每12小时抓取RSS');
}
