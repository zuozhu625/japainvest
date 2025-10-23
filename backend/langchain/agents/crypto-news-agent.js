/**
 * 数字货币新闻抓取和重写智能体
 * 完整实现 RSS 聚合 -> 正文抓取 -> 清洗 -> LangChain 重写 -> 去重 -> 入库 -> 推送的全流程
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
import EODHDNewsService from '../../src/services/eodhd-news.service.js';

const prisma = getPrismaClient();

class CryptoNewsAgent {
  constructor() {
    this.parser = new Parser({
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8'
      },
      proxy: false // 禁用代理
    });

    // RSS 源配置（动态管理，支持成功率监控）
    this.rssSources = [
      {
        name: 'CoinDesk',
        url: 'https://www.coindesk.com/arc/outboundfeeds/rss/',
        language: 'en',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'Cointelegraph',
        url: 'https://cointelegraph.com/rss',
        language: 'en',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'Decrypt',
        url: 'https://decrypt.co/feed',
        language: 'en',
        priority: 1,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'CryptoSlate',
        url: 'https://cryptoslate.com/feed/',
        language: 'en',
        priority: 2,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'BeInCrypto',
        url: 'https://beincrypto.com/feed/',
        language: 'en',
        priority: 2,
        successCount: 0,
        failureCount: 0,
        lastSuccess: null,
        lastFailure: null,
        enabled: true
      },
      {
        name: 'CoinGape',
        url: 'https://coingape.com/feed/',
        language: 'en',
        priority: 3,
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
        name: 'The Block',
        url: 'https://www.theblock.co/rss.xml',
        language: 'en',
        priority: 2
      },
      {
        name: 'CoinTelegraph Japan',
        url: 'https://jp.cointelegraph.com/rss',
        language: 'ja',
        priority: 1
      },
      {
        name: 'Bitcoin Magazine',
        url: 'https://bitcoinmagazine.com/rss',
        language: 'en',
        priority: 2
      },
      {
        name: 'Crypto News',
        url: 'https://cryptonews.com/news/feed/',
        language: 'en',
        priority: 3
      }
    ];

    // 日本人名池（用于随机作者）
    this.japaneseNames = [
      '佐藤健司', '高橋美咲', '田中大輔', '鈴木陽子', '伊藤翔',
      '渡辺彩香', '山本拓也', '中村美穂', '小林健', '加藤真央',
      '吉田航', '山田茜', '佐々木亮', '松本葵', '井上智也',
      '木村紗季', '林直樹', '清水裕子', '斎藤蓮', '森田航平'
    ];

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

    // 初始化 EODHD 新闻服务
    this.eodhdNewsService = new EODHDNewsService();

    logger.info('CryptoNewsAgent 初始化完成');
  }

  /**
   * 创建重写提示词模板
   */
  createRewritePrompt() {
    const template = `あなたは専門的な暗号通貨コンテンツ編集者です。提供された元の暗号通貨関連ニュース記事を、忠実に日本語で書き直してください。

🚨 **重要な制約事項** 🚨
1. **元の記事の核心的な事実、テーマ、データをそのまま保持してください**
2. **元の記事が暗号通貨・ブロックチェーン関連でない場合は、処理を拒否してください**
3. **元の記事にない情報を捏造したり、創作したりしないでください**
4. **元の記事の主旨や意味を変えないでください**
5. **表現方法だけを改善し、事実は完全に元の記事に基づいてください**

あなたの役割は「創造的な執筆」ではなく、「忠実な翻訳・改善」です。

最終的には、以下の4つのフィールドのみを含むJSONオブジェクトを出力してください：title、summary、content、author。

具体的な要件：

1. **title**：元のタイトルの意味を保持しつつ、簡潔で力強い日本語に。暗号通貨名やプロジェクト名は必ず含めてください。

2. **summary**：約400-600文字。元の記事の核心的な事実を要約。以下を含めてください：
   - 何の暗号通貨/プロジェクトについてか
   - 何が起きたか（事実）
   - なぜ重要か
   - 具体的な数値やデータ（あれば）

3. **content**：約800-1600文字。元の記事の内容を忠実に再構成。以下の構造を使用：

**概要**
（元の記事の核心内容を簡潔に説明。暗号通貨名、プロジェクト名、具体的な事実を含める）

**背景**
（元の記事で言及された背景情報。なければ省略可）

**テクニカル詳細**
（元の記事で言及された技術的詳細。プロトコル、アーキテクチャ、アップグレードなど。該当しない場合は省略）

**マーケット動向**
（元の記事で言及された価格、取引量、オンチェーンデータなど。具体的な数値があれば必ず記載。該当しない場合は省略）

**影響と展望**
（元の記事で言及された影響、今後の展望。投資アドバイスは避けること）

**まとめ**
（元の記事のポイントを簡潔にまとめる）

4. **author**：内部でランダムに1つの日本人名を選択してください。

⚠️ **重要な検証** ⚠️
- 元の記事が暗号通貨・ブロックチェーン・デジタル資産に関連していることを確認
- 元の記事に記載されていない情報は追加しない
- 不明な点は「詳細は不明」と明記し、捏造しない

元の記事：

元のタイトル：{original_title}

公開日：{published_at}

出典名：{source_name}

出典URL：{source_url}

本文（クリーニング後）：{clean_text}

上記の内容が暗号通貨・ブロックチェーン関連であることを確認し、忠実に日本語で書き直してください。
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

    logger.info(`🚀 开始新闻处理任务 [Batch: ${batchId}]`);

    try {
      // 重置统计
      this.resetStats();

      // 1. 检查是否需要抓取新的RSS新闻（每12小时一次）
      const shouldFetchRSS = await this.shouldFetchRSS();
      
      if (shouldFetchRSS) {
        logger.info(`📡 开始12小时RSS抓取任务`);
      const allItems = await this.fetchAllRSSFeeds();
      this.stats.fetched = allItems.length;
      logger.info(`📰 RSS 聚合完成，共获取 ${allItems.length} 条新闻`);

        // 将新抓取的新闻存储到缓存表
      if (allItems.length > 0) {
          await this.cacheRSSItems(allItems);
          logger.info(`💾 已将 ${allItems.length} 条新闻存储到缓存`);
        }
        
        // 更新最后抓取时间
        await this.updateLastFetchTime();
      } else {
        logger.info(`⏰ 距离上次RSS抓取不足12小时，跳过抓取`);
      }

      // 1.5. 获取EODHD新闻API数据（作为RSS的补充）
      if (shouldFetchRSS) {
        try {
          logger.info(`🔗 开始获取EODHD加密货币新闻`);
          const eodhdNews = await this.fetchEODHDNews();
          if (eodhdNews.length > 0) {
            await this.cacheEODHDNews(eodhdNews);
            logger.info(`💾 已将 ${eodhdNews.length} 条EODHD新闻存储到缓存`);
          }
        } catch (error) {
          logger.error(`❌ EODHD新闻获取失败:`, error.message);
        }
      }

      // 2. 处理缓存的新闻（优先处理最新的）
      const cachedNews = await this.getCachedUnprocessedNews();
      
      if (cachedNews.length > 0) {
        logger.info(`📦 发现 ${cachedNews.length} 条缓存新闻，开始处理（优先最新）`);
        
        // 处理缓存的新闻
        for (const cachedItem of cachedNews) {
          try {
            logger.info(`处理缓存新闻: ${cachedItem.title.substring(0, 50)}...`);
            await this.processCachedNewsItem(cachedItem, batchId);
          } catch (error) {
            logger.error(`处理缓存新闻失败: ${cachedItem.title}`, error);
            this.stats.failed++;
          }
        }
      } else {
        logger.info(`📭 没有未处理的缓存新闻`);
      }

      // 3. 记录批次统计
      const duration = Date.now() - startTime;
      await this.saveBatchStats(batchId, duration);

      logger.info(`✅ 新闻处理任务完成 [Batch: ${batchId}]`);
      logger.info(`统计: 抓取=${this.stats.fetched}, 处理=${this.stats.processed}, 成功=${this.stats.success}, 失败=${this.stats.failed}, 重复=${this.stats.duplicate}, 摘要=${this.stats.abstract}`);

      return {
        batchId,
        duration,
        stats: this.stats
      };

    } catch (error) {
      logger.error(`新闻处理任务失败 [Batch: ${batchId}]:`, error);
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
        logger.info(`📡 抓取 RSS: ${source.name} (优先级: ${source.priority}, 成功率: ${this.getSuccessRate(source)}%)`);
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
            freshnessScore: Math.max(0, (pubDate.getTime() - thirtyMinutesAgo.getTime()) / (1000 * 60 * 60))
          };
        });

        allItems.push(...items);
        logger.info(`✓ ${source.name}: ${items.length} 条 (最新: ${items[0]?.pubDate?.toISOString()?.substring(0, 16)})`);

      } catch (error) {
        // 记录失败
        this.recordSourceFailure(source);
        logger.error(`抓取 RSS 失败 [${source.name}]:`, error.message);
        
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

    logger.info(`📊 RSS聚合统计: 总计 ${allItems.length} 条，最新: ${allItems[0]?.pubDate?.toISOString()?.substring(0, 16)}`);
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
    logger.info('🔄 尝试激活备用新闻源');
    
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
        logger.info(`🧪 测试备用源: ${backupSource.name}`);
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
        logger.info(`✅ 已激活备用源: ${backupSource.name}`);
        
        // 最多激活2个备用源
        if (this.getEnabledSources().length >= 5) break;
        
      } catch (error) {
        logger.warn(`备用源测试失败: ${backupSource.name} - ${error.message}`);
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
          }
        },
        orderBy: [
          { pubDate: 'desc' }, // 优先处理发布时间最新的
          { freshnessScore: 'desc' }, // 其次按新鲜度分数排序
          { sourcePriority: 'asc' } // 最后按来源优先级排序
        ],
        take: 3 // 每次最多处理3条（避免过载）
      });

      return cachedNews;
    } catch (error) {
      logger.error('获取缓存新闻失败:', error);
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
          source: 'crypto-news-agent',
          endpoint: '/internal/rss-fetch',
          status: 'processed'
        },
        orderBy: {
          timestamp: 'desc'
        }
      });

      if (!lastFetch) {
        logger.info('🆕 首次运行，需要抓取RSS');
        return true;
      }

      const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
      const shouldFetch = lastFetch.timestamp < twelveHoursAgo;
      
      if (shouldFetch) {
        logger.info(`⏰ 距离上次RSS抓取已超过12小时，需要抓取`);
      } else {
        const nextFetch = new Date(lastFetch.timestamp.getTime() + 12 * 60 * 60 * 1000);
        logger.info(`⏰ 距离下次RSS抓取还有: ${Math.round((nextFetch - new Date()) / (1000 * 60 * 60))} 小时`);
      }

      return shouldFetch;
    } catch (error) {
      logger.error('检查RSS抓取时间失败:', error);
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
          source: 'crypto-news-agent',
          endpoint: '/internal/rss-fetch',
          payload: JSON.stringify({
            action: 'rss_fetch_completed',
            timestamp: new Date().toISOString()
          }),
          status: 'processed',
          timestamp: new Date()
        }
      });
      logger.info('✅ 已更新RSS抓取时间');
    } catch (error) {
      logger.error('更新RSS抓取时间失败:', error);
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

      logger.info(`💾 已缓存 ${cacheData.length} 条RSS新闻`);
    } catch (error) {
      logger.error('缓存RSS新闻失败:', error);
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
      logger.debug(`跳过重复新闻 (30分钟内): ${cachedItem.title}`);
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
        logger.info(`🔍 抓取原文内容 (尝试 ${fetchAttempts + 1}/${maxAttempts}): ${cachedItem.link}`);
        articleContent = await this.fetchArticleContent(cachedItem.link);
        
        // 验证抓取到的内容是否足够详细
        if (articleContent && articleContent.length > 500) {
          logger.info(`✅ 成功抓取原文内容，长度: ${articleContent.length} 字符`);
          
          // 🔍 记录原文内容片段（用于调试）
          const preview = articleContent.substring(0, 300).replace(/\s+/g, ' ');
          logger.debug(`原文预览: ${preview}...`);
          
          break;
        } else {
          throw new Error('抓取到的内容太短，可能不是完整文章');
        }
      } catch (error) {
        fetchAttempts++;
        logger.warn(`抓取原文失败 (尝试 ${fetchAttempts}/${maxAttempts}): ${error.message}`);
        
        if (fetchAttempts >= maxAttempts) {
          logger.error(`❌ 无法获取原文内容，跳过此新闻: ${cachedItem.title}`);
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
      
      logger.info(`✅ 成功清洗原文内容，长度: ${cleanedContent.text.length} 字符`);
      
      // 🔍 记录清洗后的内容预览（用于调试）
      const cleanPreview = cleanedContent.text.substring(0, 500).replace(/\s+/g, ' ');
      logger.info(`清洗后标题: ${cleanedContent.title}`);
      logger.debug(`清洗后内容预览: ${cleanPreview}...`);
      
      // 🔍 验证原文内容是否与加密货币相关
      const relevanceCheck = this.validateCryptoRelevance(cleanedContent.text);
      if (!relevanceCheck.isRelevant) {
        logger.warn(`⚠️ 原文内容与加密货币无关，跳过处理 (匹配: ${relevanceCheck.matchCount}个关键词)`);
        logger.warn(`标题: ${cachedItem.title.substring(0, 100)}`);
        this.stats.failed++;
        await this.markCacheAsProcessed(cachedItem.id);
        return; // 跳过非加密货币相关的内容
      }
      
      logger.info(`✅ 原文加密货币相关性验证通过 (置信度: ${relevanceCheck.confidence}%, 匹配: ${relevanceCheck.matchCount}个关键词)`);
      
    } catch (error) {
      logger.error(`❌ 清洗原文内容失败: ${error.message}`);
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
      logger.debug(`跳过重复内容: ${cachedItem.title}`);
      this.stats.duplicate++;
      
      // 标记为已处理
      await this.markCacheAsProcessed(cachedItem.id);
      return;
    }

    // LangChain 重写
    const rewrittenArticle = await this.rewriteArticle(cachedItem, cleanedContent);
    
    if (!rewrittenArticle) {
      logger.error(`重写失败: ${cachedItem.title}`);
      this.stats.failed++;
      
      // 标记为已处理（即使失败）
      await this.markCacheAsProcessed(cachedItem.id);
      return;
    }

    // 🔍 验证生成的文章是否与加密货币相关
    if (!this.validateGeneratedArticle(rewrittenArticle)) {
      logger.error(`❌ AI生成的文章与加密货币无关，拒绝保存！`);
      logger.error(`这可能是因为：1) 原文抓取错误 2) AI模型偏离主题 3) 提示词问题`);
      this.stats.failed++;
      
      // 标记为已处理（防止重复处理）
      await this.markCacheAsProcessed(cachedItem.id);
      return;
    }

    // 生成 slug
    const slug = this.generateSlug(rewrittenArticle.title);

    // 入库
    const savedArticle = await this.saveArticle({
      ...rewrittenArticle,
      sourceName: cachedItem.sourceName,
      sourceUrl: cachedItem.link,
      publishedAt: new Date(cachedItem.pubDate),
      slug,
      contentHash,
      contentStatus: cleanedContent.status,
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

    logger.info(`✓ 处理成功: ${rewrittenArticle.title.substring(0, 50)}...`);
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
      logger.error('标记缓存为已处理失败:', error);
    }
  }

  /**
   * 2. 处理单条新闻（保留原方法作为备用）
   */
  async processNewsItem(item, batchId) {
    this.stats.processed++;

    const now = new Date();
    const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);

    // 2.1 检查 URL 是否已存在（30分钟内）
    const existing = await prisma.article.findFirst({
      where: { 
        url: item.link,
        createdAt: {
          gte: thirtyMinutesAgo // 只检查30分钟内的记录
        }
      }
    });

    if (existing) {
      logger.debug(`跳过重复新闻 (30分钟内): ${item.title}`);
      this.stats.duplicate++;
      return;
    }

    // 2.2 抓取正文（失败时使用RSS摘要）
    let articleContent = '';
    try {
      articleContent = await this.fetchArticleContent(item.link);
    } catch (error) {
      logger.warn(`抓取正文失败，使用RSS摘要: ${item.title}`);
      articleContent = item.rssDescription || '';
    }
    
    // 2.3 清洗正文
    const cleanedContent = this.cleanArticleContent(articleContent, item);
    
    // 2.4 生成内容哈希
    const contentHash = this.generateContentHash(cleanedContent.text);
    
    // 2.5 检查内容哈希是否重复
    const duplicateContent = await prisma.article.findFirst({
      where: { 
        OR: [
          { externalId: contentHash },
          { url: item.link }
        ]
      }
    });

    if (duplicateContent) {
      logger.debug(`跳过重复内容: ${item.title}`);
      this.stats.duplicate++;
      return;
    }

    // 2.6 LangChain 重写（带重试）
    const rewrittenArticle = await this.rewriteArticle(item, cleanedContent);
    
    if (!rewrittenArticle) {
      logger.error(`重写失败: ${item.title}`);
      this.stats.failed++;
      return;
    }

    // 2.7 生成 slug
    const slug = this.generateSlug(rewrittenArticle.title);

    // 2.8 入库
    const savedArticle = await this.saveArticle({
      ...rewrittenArticle,
      sourceName: item.sourceName,
      sourceUrl: item.link,
      publishedAt: new Date(item.pubDate),
      slug,
      contentHash,
      contentStatus: cleanedContent.status,
      batchId
    });

    // 2.9 推送到前端 API
    await this.pushToFrontendAPI(savedArticle);

    this.stats.success++;
    if (cleanedContent.status === 'abstract') {
      this.stats.abstract++;
    }

    logger.info(`✓ 处理成功: ${rewrittenArticle.title.substring(0, 50)}...`);
  }

  /**
   * 3. 抓取文章正文（带重试）
   */
  async fetchArticleContent(url, retries = 3) {
    for (let i = 0; i < retries; i++) {
      try {
        const response = await axios.get(url, {
          timeout: 15000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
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
          logger.warn(`抓取失败，${delay}ms 后重试 (${i + 1}/${retries}): ${url}`);
          await this.sleep(delay);
        } else {
          logger.error(`抓取失败，已达最大重试次数: ${url}`);
          throw error;
        }
      }
    }
  }

  /**
   * 4. 清洗文章正文
   */
  cleanArticleContent(html, item) {
    try {
      const $ = cheerio.load(html);

      // 4.1 移除噪声标签
      $('script, style, svg, noscript, iframe, nav, footer, header, aside').remove();
      $('.social-share, .related-articles, .advertisement, .ad-container, .subscribe-box').remove();
      $('[class*="share"], [class*="recommend"], [class*="related"]').remove();

      // 4.2 提取标题
      let title = $('meta[property="og:title"]').attr('content') || 
                  $('h1').first().text() || 
                  item.title;

      // 4.3 提取正文 - 更全面的选择器策略
      const contentSelectors = [
        // 文章容器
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
        // 更通用的选择器
        '.post-body',
        '.article-text',
        '.story-body',
        '.article-main',
        '.main-content',
        '.text-content',
        // 特定网站的选择器
        '[data-module="ArticleBody"]',
        '.ArticleBody',
        '.article__body',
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
          logger.warn('使用body内容作为文章内容');
        } else {
          throw new Error('无法从网页中提取到有效的文章内容');
        }
      }

      // 4.4 清理正文
      $content.find('img, video, audio').remove(); // 移除媒体元素
      
      // 将相对链接转为绝对链接
      const baseUrl = new URL(item.link).origin;
      $content.find('a[href^="/"]').each((i, elem) => {
        const href = $(elem).attr('href');
        $(elem).attr('href', baseUrl + href);
      });

      // 4.5 提取纯文本和HTML
      let text = $content.text().trim().replace(/\s+/g, ' ');
      let htmlContent = $content.html();

      // 4.6 控制长度上限（10000-12000字符）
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
      logger.error('清洗正文失败:', error);
      throw new Error(`清洗正文失败: ${error.message}`);
    }
  }

  /**
   * 5. LangChain 重写文章（带JSON校验和重试）
   */
  async rewriteArticle(item, cleanedContent, retries = 2) {
    for (let i = 0; i <= retries; i++) {
      try {
        // 5.1 准备输入
        const input = {
          original_title: cleanedContent.title,
          published_at: item.pubDate,
          source_name: item.sourceName,
          source_url: item.link,
          clean_text: cleanedContent.text.substring(0, 10000) // 限制输入长度
        };

        // 5.2 调用 LangChain 重写
        logger.info(`🤖 LangChain 重写中... (尝试 ${i + 1}/${retries + 1})`);
        const result = await this.rewriteChain.call(input);
        
        // 5.3 提取和清理JSON
        let jsonText = result.text.trim();
        
        // 移除可能的 markdown 代码块标记
        jsonText = jsonText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
        jsonText = jsonText.replace(/^```\s*/i, '').replace(/\s*```$/i, '');
        
        // 5.4 解析JSON
        const parsed = JSON.parse(jsonText);

        // 5.5 验证必需字段
        if (!parsed.title || !parsed.summary || !parsed.content || !parsed.author) {
          throw new Error('JSON缺少必需字段');
        }

        // 5.6 随机选择日本人名作为作者（如果模型没有正确设置）
        if (!this.japaneseNames.includes(parsed.author)) {
          parsed.author = this.japaneseNames[Math.floor(Math.random() * this.japaneseNames.length)];
        }

        logger.info('✓ LangChain 重写成功');
        return parsed;

      } catch (error) {
        logger.warn(`重写失败 (尝试 ${i + 1}/${retries + 1}):`, error.message);
        
        if (i === retries) {
          // 最后一次失败，切换到摘要模式
          logger.warn('切换到摘要模式');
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
   * 验证内容是否与加密货币相关
   */
  validateCryptoRelevance(text) {
    // 加密货币相关关键词（英文和日文）
    const cryptoKeywords = [
      // 加密货币名称
      'bitcoin', 'btc', 'ethereum', 'eth', 'crypto', 'cryptocurrency', 'blockchain',
      'defi', 'nft', 'token', 'coin', 'altcoin', 'stablecoin', 'dogecoin', 'doge',
      'ripple', 'xrp', 'cardano', 'ada', 'polkadot', 'dot', 'solana', 'sol',
      'binance', 'bnb', 'avalanche', 'avax', 'polygon', 'matic', 'chainlink', 'link',
      'uniswap', 'uni', 'aave', 'compound', 'maker', 'dao', 'sushi', 'curve',
      // 技术术语
      'mining', 'wallet', 'exchange', 'trading', 'dex', 'cex', 'consensus',
      'proof-of-work', 'pow', 'proof-of-stake', 'pos', 'smart contract', 'dapp',
      'metaverse', 'web3', 'layer2', 'l2', 'rollup', 'sidechain', 'crosschain',
      // 日文关键词
      'ビットコイン', 'イーサリアム', '暗号通貨', '仮想通貨', 'ブロックチェーン',
      'デジタル資産', 'トークン', 'コイン', 'マイニング', '採掘',
      'ウォレット', '取引所', 'デフィ', 'NFT', 'スマートコントラクト',
      // 组织和交易所
      'coinbase', 'kraken', 'gemini', 'ftx', 'okx', 'bybit', 'kucoin',
      'opensea', 'rarible', 'pancakeswap', 'metamask', 'ledger', 'trezor'
    ];

    const lowerText = text.toLowerCase();
    
    // 检查是否包含至少2个加密货币关键词
    const matchCount = cryptoKeywords.filter(keyword => 
      lowerText.includes(keyword.toLowerCase())
    ).length;

    return {
      isRelevant: matchCount >= 2,
      matchCount,
      confidence: Math.min(matchCount * 10, 100) // 每匹配一个关键词增加10%置信度
    };
  }

  /**
   * 验证生成的文章是否与加密货币相关
   */
  validateGeneratedArticle(article) {
    const combinedText = `${article.title} ${article.summary} ${article.content}`.toLowerCase();
    
    const validation = this.validateCryptoRelevance(combinedText);
    
    if (!validation.isRelevant) {
      logger.error(`❌ 生成的文章与加密货币无关！匹配关键词: ${validation.matchCount}`);
      logger.error(`标题: ${article.title.substring(0, 100)}`);
      logger.error(`摘要: ${article.summary.substring(0, 200)}`);
      return false;
    }

    logger.info(`✅ 文章加密货币相关性验证通过 (置信度: ${validation.confidence}%, 匹配: ${validation.matchCount}个关键词)`);
    return true;
  }

  /**
   * 6. 生成内容哈希
   */
  generateContentHash(text) {
    // 对正文前4000-6000字符做哈希
    const hashText = text.substring(0, 5000);
    return crypto.createHash('sha256').update(hashText).digest('hex');
  }

  /**
   * 7. 生成 slug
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
   * 8. 保存到数据库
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
        const authorEmail = `${data.author.toLowerCase().replace(/\s+/g, '.')}.${emailSuffix}@ai-crypto-analyst.jp`;
        
        author = await prisma.author.create({
          data: {
            name: data.author,
            email: authorEmail,
            title: 'AI 暗号通貨アナリスト',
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
          category: 'crypto-news',
          subcategory: 'crypto-news',
          language: 'ja',
          status: 'published',
          authorId: author.id,
          url: data.sourceUrl,
          source: data.sourceName,
          externalId: data.contentHash,
          publishedAt: data.publishedAt,
          featured: false,
          viewCount: 0
        }
      });

      logger.info(`💾 文章已保存: ${article.id}`);
      return article;

    } catch (error) {
      logger.error('保存文章失败:', error);
      throw error;
    }
  }

  /**
   * 9. 推送到数字货币新闻上传 API
   */
  async pushToFrontendAPI(article) {
    try {
      // 使用后端的数字货币新闻上传API
      const apiUrl = 'http://localhost:8090/api/v1/webhook/crypto/news';
      
      await axios.post(apiUrl, {
        source: 'crypto-news-agent',
        timestamp: new Date().toISOString(),
        data: {
          articles: [{
            title: article.title,
            summary: article.summary,
            content: article.content,
            slug: article.slug, // 添加缺失的slug字段
            author: article.author,
            symbol: this.extractSymbol(article.title), // 从标题中提取数字货币符号
            subcategory: '市场动向',
            publishedAt: article.publishedAt,
            metadata: {
              category: 'crypto-news',
              source: 'AI重写',
              tags: ['数字货币', '市场分析']
            }
          }]
        }
      }, {
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      logger.info('📤 已推送到数字货币新闻API');

    } catch (error) {
      logger.warn('推送到数字货币新闻API失败:', error.message);
      // 不抛出错误，因为文章已保存
    }
  }

  /**
   * 从标题中提取数字货币符号
   */
  extractSymbol(title) {
    const symbols = ['BTC', 'ETH', 'ADA', 'DOT', 'LINK', 'UNI', 'AAVE', 'SOL', 'MATIC', 'AVAX', 'ATOM', 'NEAR'];
    
    for (const symbol of symbols) {
      if (title.toUpperCase().includes(symbol)) {
        return symbol;
      }
    }
    
    // 如果没有找到具体符号，返回通用符号
    return 'CRYPTO';
  }

  /**
   * 保存批次统计
   */
  async saveBatchStats(batchId, duration) {
    try {
      await prisma.webhookLog.create({
        data: {
          source: 'crypto-news-agent',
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
      logger.error('保存批次统计失败:', error);
    }
  }

  /**
   * 工具方法
   */
  generateBatchId() {
    return `batch_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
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
    
    logger.info(`🔍 选择策略: 优先最新 ${count} 条新闻`);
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
   * 获取EODHD加密货币新闻
   */
  async fetchEODHDNews() {
    try {
      logger.info(`🔗 开始从EODHD API获取加密货币新闻`);
      
      // 获取加密货币新闻
      const cryptoNews = await this.eodhdNewsService.getCryptoNews();
      
      // 转换为标准格式
      const standardizedNews = cryptoNews.map(article => ({
        title: article.title,
        link: article.link,
        description: article.description || article.content?.substring(0, 200) + '...',
        pubDate: new Date(article.date),
        content: article.content,
        source: 'EODHD',
        category: 'crypto',
        symbols: article.symbols || [],
        tags: article.tags || []
      }));

      logger.info(`✅ EODHD API返回 ${standardizedNews.length} 条加密货币新闻`);
      return standardizedNews;
    } catch (error) {
      logger.error(`❌ 获取EODHD新闻失败:`, error);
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
          logger.error(`缓存EODHD新闻项失败: ${item.title}`, error);
        }
      }

      logger.info(`💾 成功缓存 ${cachedCount} 条EODHD新闻`);
      return cachedCount;
    } catch (error) {
      logger.error(`❌ 缓存EODHD新闻失败:`, error);
      throw error;
    }
  }
}

export { CryptoNewsAgent };

// 导出智能体类，不自动启动
export default CryptoNewsAgent;

// 如果直接运行此文件，则启动智能体
if (import.meta.url === `file://${process.argv[1]}`) {
  const agent = new CryptoNewsAgent();
  
  // 立即执行一次
  agent.run().catch(console.error);
  
  // 每 1 小时执行一次（处理缓存新闻，12小时才抓取RSS）
  setInterval(() => {
    agent.run().catch(console.error);
  }, 60 * 60 * 1000);
  
  logger.info('🚀 数字货币新闻智能体已启动 - 每小时处理缓存新闻，每12小时抓取RSS');
}
