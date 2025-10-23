/**
 * 动态Sitemap生成器 - 四重防护版本
 * 基于bongda.site防坑规范，防止反复踩坑
 */

const API_BASE_URL = 'http://localhost:8090';
const BASE_URL = 'https://japainvest.site';

// ============= 防护3: 禁用内存缓存 =============
let cachedSitemap = null;
let lastCacheTime = 0;
const CACHE_DURATION = 0; // 禁用缓存，确保sitemap始终最新

export async function GET() {
  const now = Date.now();
  
  console.log('[Sitemap] ==========================================');
  console.log('[Sitemap] 生成新的sitemap...');
  
  const currentTime = new Date().toISOString();
  
  // 静态页面
  const staticPages = [
    { loc: '/', priority: 1.0, changefreq: 'hourly' },
    { loc: '/crypto-news', priority: 0.9, changefreq: 'hourly' },
    { loc: '/stocks-news', priority: 0.9, changefreq: 'hourly' },
    { loc: '/crypto-individual', priority: 0.9, changefreq: 'hourly' },
    { loc: '/stock-individual', priority: 0.9, changefreq: 'hourly' },
    { loc: '/crypto-expert-insight', priority: 0.8, changefreq: 'daily' },
    { loc: '/stock-expert-insight', priority: 0.8, changefreq: 'daily' },
    { loc: '/crypto-qa', priority: 0.7, changefreq: 'daily' },
    { loc: '/stock-qa', priority: 0.7, changefreq: 'daily' },
  ];
  
  const dynamicPages = [];
  
  // ============ 获取加密货币新闻（四重防护版） ============
  try {
    let allCryptoNews = [];
    let page = 1;
    let hasMore = true;
    let filteredCount = 0; // 统计被过滤的数量
    
    console.log('[Sitemap] 开始抓取加密货币新闻...');
    
    // 防护4: 扩展到20页，支持2000条新闻
    while (hasMore && page <= 20) {
      // ============= 防护1: 显式status参数 =============
      // ⚠️ 关键：必须显式传递status=published
      // 不要依赖API默认行为！
      const response = await fetch(
        `${API_BASE_URL}/api/v1/articles?category=crypto-news&page=${page}&limit=100&status=published`
      );
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.data && data.data.length > 0) {
          // ============= 防护2: 二次过滤 + 状态验证 =============
          const publishedNews = data.data.filter((item) => {
            // 验证1: status字段必须存在
            if (!item.status) {
              console.warn(`[Sitemap] ⚠️ 加密货币新闻ID ${item.id} 缺少status字段`);
              filteredCount++;
              return false;
            }
            
            // 验证2: status必须为published
            if (item.status !== 'published') {
              console.warn(`[Sitemap] ⚠️ 跳过非published加密货币新闻: ID ${item.id}, status=${item.status}`);
              filteredCount++;
              return false;
            }
            
            return true;
          });
          
          allCryptoNews = allCryptoNews.concat(publishedNews);
          
          // 详细日志
          const filtered = data.data.length - publishedNews.length;
          console.log(
            `[Sitemap] 加密货币新闻第${page}页: ${publishedNews.length}条published` +
            (filtered > 0 ? `，过滤掉${filtered}条` : '')
          );
          
          // 检查是否还有下一页
          hasMore = data.pagination && data.pagination.hasNext;
          page++;
        } else {
          hasMore = false;
        }
      } else {
        // ============= 防护4: 防止死循环 =============
        console.error(`[Sitemap] ❌ 加密货币新闻API返回错误: ${response.status} (page ${page})`);
        hasMore = false;
      }
    }
    
    // 添加到sitemap
    dynamicPages.push(...allCryptoNews.map((item) => ({
      loc: `/crypto-news/${item.id}`,
      lastmod: item.updatedAt || item.createdAt || currentTime,
      changefreq: 'daily',
      priority: 0.7,
    })));
    
    // ============= 防护3: 详细日志 =============
    console.log(`[Sitemap] ✅ 已添加 ${allCryptoNews.length} 个published加密货币新闻（共${page-1}页）`);
    if (filteredCount > 0) {
      console.log(`[Sitemap] ⚠️ 总共过滤掉 ${filteredCount} 条非published加密货币新闻`);
    }
    
  } catch (error) {
    console.error('[Sitemap] ❌ 获取加密货币新闻失败:', error.message);
  }
  
  // ============ 获取股票新闻（四重防护版） ============
  try {
    let allStockNews = [];
    let page = 1;
    let hasMore = true;
    let filteredCount = 0;
    
    console.log('[Sitemap] 开始抓取股票新闻...');
    
    while (hasMore && page <= 20) {
      // ============= 防护1: 显式status参数 =============
      const response = await fetch(
        `${API_BASE_URL}/api/v1/articles?category=stock-news&page=${page}&limit=100&status=published`
      );
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.data && data.data.length > 0) {
          // ============= 防护2: 二次过滤 + 状态验证 =============
          const publishedNews = data.data.filter((item) => {
            if (!item.status) {
              console.warn(`[Sitemap] ⚠️ 股票新闻ID ${item.id} 缺少status字段`);
              filteredCount++;
              return false;
            }
            
            if (item.status !== 'published') {
              console.warn(`[Sitemap] ⚠️ 跳过非published股票新闻: ID ${item.id}, status=${item.status}`);
              filteredCount++;
              return false;
            }
            
            return true;
          });
          
          allStockNews = allStockNews.concat(publishedNews);
          
          const filtered = data.data.length - publishedNews.length;
          console.log(
            `[Sitemap] 股票新闻第${page}页: ${publishedNews.length}条published` +
            (filtered > 0 ? `，过滤掉${filtered}条` : '')
          );
          
          hasMore = data.pagination && data.pagination.hasNext;
          page++;
        } else {
          hasMore = false;
        }
      } else {
        console.error(`[Sitemap] ❌ 股票新闻API返回错误: ${response.status} (page ${page})`);
        hasMore = false;
      }
    }
    
    dynamicPages.push(...allStockNews.map((item) => ({
      loc: `/stocks-news/${item.id}`,
      lastmod: item.updatedAt || item.createdAt || currentTime,
      changefreq: 'daily',
      priority: 0.7,
    })));
    
    console.log(`[Sitemap] ✅ 已添加 ${allStockNews.length} 个published股票新闻（共${page-1}页）`);
    if (filteredCount > 0) {
      console.log(`[Sitemap] ⚠️ 总共过滤掉 ${filteredCount} 条非published股票新闻`);
    }
    
  } catch (error) {
    console.error('[Sitemap] ❌ 获取股票新闻失败:', error.message);
  }
  
  // ============ 获取加密货币个股分析（四重防护版） ============
  try {
    let allCryptoAnalysis = [];
    let page = 1;
    let hasMore = true;
    let filteredCount = 0;
    
    console.log('[Sitemap] 开始抓取加密货币个股分析...');
    console.warn('[Sitemap] ⚠️ 注意：crypto-individual API不支持status参数，需要二次过滤');
    
    while (hasMore && page <= 20) {
      // ============= 防护1: API调用（此API不支持status参数） =============
      const response = await fetch(
        `${API_BASE_URL}/api/v1/crypto-individual?page=${page}&limit=100`
      );
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.data && data.data.length > 0) {
          // ============= 防护2: 强制二次过滤（关键！） =============
          const publishedAnalysis = data.data.filter((item) => {
            // 由于API不支持status过滤，这里必须进行严格验证
            if (!item.status) {
              console.warn(`[Sitemap] ⚠️ 加密货币分析ID ${item.id} 缺少status字段`);
              filteredCount++;
              return false;
            }
            
            if (item.status !== 'published') {
              console.warn(`[Sitemap] ⚠️ 跳过非published加密货币分析: ID ${item.id}, status=${item.status}`);
              filteredCount++;
              return false;
            }
            
            return true;
          });
          
          allCryptoAnalysis = allCryptoAnalysis.concat(publishedAnalysis);
          
          const filtered = data.data.length - publishedAnalysis.length;
          console.log(
            `[Sitemap] 加密货币分析第${page}页: ${publishedAnalysis.length}条published` +
            (filtered > 0 ? `，过滤掉${filtered}条` : '')
          );
          
          hasMore = data.pagination && data.pagination.hasNext;
          page++;
        } else {
          hasMore = false;
        }
      } else {
        console.error(`[Sitemap] ❌ 加密货币分析API返回错误: ${response.status} (page ${page})`);
        hasMore = false;
      }
    }
    
    dynamicPages.push(...allCryptoAnalysis.map((item) => ({
      loc: `/crypto-individual/${item.id}`,
      lastmod: item.updatedAt || item.createdAt || currentTime,
      changefreq: 'weekly',
      priority: 0.6,
    })));
    
    console.log(`[Sitemap] ✅ 已添加 ${allCryptoAnalysis.length} 个published加密货币分析（共${page-1}页）`);
    if (filteredCount > 0) {
      console.log(`[Sitemap] ⚠️ 总共过滤掉 ${filteredCount} 条非published加密货币分析`);
    }
    
  } catch (error) {
    console.error('[Sitemap] ❌ 获取加密货币个股分析失败:', error.message);
  }
  
  // ============ 获取股票个股分析（四重防护版） ============
  try {
    let allStockAnalysis = [];
    let page = 1;
    let hasMore = true;
    let filteredCount = 0;
    
    console.log('[Sitemap] 开始抓取股票个股分析...');
    console.warn('[Sitemap] ⚠️ 注意：stock-individual API不支持status参数，需要二次过滤');
    
    while (hasMore && page <= 20) {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/stock-individual?page=${page}&limit=100`
      );
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.data && data.data.length > 0) {
          // ============= 防护2: 强制二次过滤 =============
          const publishedAnalysis = data.data.filter((item) => {
            if (!item.status) {
              console.warn(`[Sitemap] ⚠️ 股票分析ID ${item.id} 缺少status字段`);
              filteredCount++;
              return false;
            }
            
            if (item.status !== 'published') {
              console.warn(`[Sitemap] ⚠️ 跳过非published股票分析: ID ${item.id}, status=${item.status}`);
              filteredCount++;
              return false;
            }
            
            return true;
          });
          
          allStockAnalysis = allStockAnalysis.concat(publishedAnalysis);
          
          const filtered = data.data.length - publishedAnalysis.length;
          console.log(
            `[Sitemap] 股票分析第${page}页: ${publishedAnalysis.length}条published` +
            (filtered > 0 ? `，过滤掉${filtered}条` : '')
          );
          
          hasMore = data.pagination && data.pagination.hasNext;
          page++;
        } else {
          hasMore = false;
        }
      } else {
        console.error(`[Sitemap] ❌ 股票分析API返回错误: ${response.status} (page ${page})`);
        hasMore = false;
      }
    }
    
    dynamicPages.push(...allStockAnalysis.map((item) => ({
      loc: `/stock-individual/${item.id}`,
      lastmod: item.updatedAt || item.createdAt || currentTime,
      changefreq: 'weekly',
      priority: 0.6,
    })));
    
    console.log(`[Sitemap] ✅ 已添加 ${allStockAnalysis.length} 个published股票分析（共${page-1}页）`);
    if (filteredCount > 0) {
      console.log(`[Sitemap] ⚠️ 总共过滤掉 ${filteredCount} 条非published股票分析`);
    }
    
  } catch (error) {
    console.error('[Sitemap] ❌ 获取股票个股分析失败:', error.message);
  }
  
  // ============ 获取加密货币专家见解（四重防护版） ============
  try {
    let allCryptoInsights = [];
    let page = 1;
    let hasMore = true;
    let filteredCount = 0;
    
    console.log('[Sitemap] 开始抓取加密货币专家见解...');
    
    while (hasMore && page <= 20) {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/articles?category=crypto-expert-insight&page=${page}&limit=100&status=published`
      );
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.data && data.data.length > 0) {
          const publishedInsights = data.data.filter((item) => {
            if (!item.status) {
              console.warn(`[Sitemap] ⚠️ 加密货币见解ID ${item.id} 缺少status字段`);
              filteredCount++;
              return false;
            }
            
            if (item.status !== 'published') {
              console.warn(`[Sitemap] ⚠️ 跳过非published加密货币见解: ID ${item.id}, status=${item.status}`);
              filteredCount++;
              return false;
            }
            
            return true;
          });
          
          allCryptoInsights = allCryptoInsights.concat(publishedInsights);
          
          const filtered = data.data.length - publishedInsights.length;
          console.log(
            `[Sitemap] 加密货币见解第${page}页: ${publishedInsights.length}条published` +
            (filtered > 0 ? `，过滤掉${filtered}条` : '')
          );
          
          hasMore = data.pagination && data.pagination.hasNext;
          page++;
        } else {
          hasMore = false;
        }
      } else {
        console.error(`[Sitemap] ❌ 加密货币见解API返回错误: ${response.status} (page ${page})`);
        hasMore = false;
      }
    }
    
    dynamicPages.push(...allCryptoInsights.map((item) => ({
      loc: `/crypto-expert-insight/${item.id}`,
      lastmod: item.updatedAt || item.createdAt || currentTime,
      changefreq: 'weekly',
      priority: 0.6,
    })));
    
    console.log(`[Sitemap] ✅ 已添加 ${allCryptoInsights.length} 个published加密货币见解（共${page-1}页）`);
    if (filteredCount > 0) {
      console.log(`[Sitemap] ⚠️ 总共过滤掉 ${filteredCount} 条非published加密货币见解`);
    }
    
  } catch (error) {
    console.error('[Sitemap] ❌ 获取加密货币专家见解失败:', error.message);
  }
  
  // ============ 获取股票专家见解（四重防护版） ============
  try {
    let allStockInsights = [];
    let page = 1;
    let hasMore = true;
    let filteredCount = 0;
    
    console.log('[Sitemap] 开始抓取股票专家见解...');
    
    while (hasMore && page <= 20) {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/articles?category=stock-expert-insight&page=${page}&limit=100&status=published`
      );
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.data && data.data.length > 0) {
          const publishedInsights = data.data.filter((item) => {
            if (!item.status) {
              console.warn(`[Sitemap] ⚠️ 股票见解ID ${item.id} 缺少status字段`);
              filteredCount++;
              return false;
            }
            
            if (item.status !== 'published') {
              console.warn(`[Sitemap] ⚠️ 跳过非published股票见解: ID ${item.id}, status=${item.status}`);
              filteredCount++;
              return false;
            }
            
            return true;
          });
          
          allStockInsights = allStockInsights.concat(publishedInsights);
          
          const filtered = data.data.length - publishedInsights.length;
          console.log(
            `[Sitemap] 股票见解第${page}页: ${publishedInsights.length}条published` +
            (filtered > 0 ? `，过滤掉${filtered}条` : '')
          );
          
          hasMore = data.pagination && data.pagination.hasNext;
          page++;
        } else {
          hasMore = false;
        }
      } else {
        console.error(`[Sitemap] ❌ 股票见解API返回错误: ${response.status} (page ${page})`);
        hasMore = false;
      }
    }
    
    dynamicPages.push(...allStockInsights.map((item) => ({
      loc: `/stock-expert-insight/${item.id}`,
      lastmod: item.updatedAt || item.createdAt || currentTime,
      changefreq: 'weekly',
      priority: 0.6,
    })));
    
    console.log(`[Sitemap] ✅ 已添加 ${allStockInsights.length} 个published股票见解（共${page-1}页）`);
    if (filteredCount > 0) {
      console.log(`[Sitemap] ⚠️ 总共过滤掉 ${filteredCount} 条非published股票见解`);
    }
    
  } catch (error) {
    console.error('[Sitemap] ❌ 获取股票专家见解失败:', error.message);
  }
  
  // 合并所有页面
  const allPages = [...staticPages, ...dynamicPages];
  
  console.log('[Sitemap] ==========================================');
  console.log(`[Sitemap] 📊 静态页面: ${staticPages.length} 个`);
  console.log(`[Sitemap] 📊 动态页面: ${dynamicPages.length} 个`);
  console.log(`[Sitemap] 📊 总计: ${allPages.length} 个页面`);
  console.log('[Sitemap] ==========================================');
  
  // 生成XML
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allPages.map(url => `  <url>
    <loc>${BASE_URL}${url.loc}</loc>
    ${url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : `<lastmod>${currentTime}</lastmod>`}
    ${url.changefreq ? `<changefreq>${url.changefreq}</changefreq>` : ''}
    ${url.priority !== undefined ? `<priority>${url.priority}</priority>` : ''}
  </url>`).join('\n')}
</urlset>`;

  // ============= 防护3: CDN缓存控制 =============
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600', // 10分钟CDN缓存（而非1小时）
      'X-Sitemap-Generated': new Date(now).toISOString(),
      'X-Sitemap-Cached': 'false',
      'X-Sitemap-Pages': allPages.length.toString(),
      'X-Sitemap-Protection': 'four-layer-enabled',
    },
  });
}
