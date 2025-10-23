/**
 * Astro 中间件
 * 处理URL规范化重定向和HTTP响应头优化
 * 
 * 参考自：SEO优化终极指南 v3.0
 * 关键功能：
 * 1. URL规范化301重定向
 * 2. 生产环境移除noindex头部
 * 3. 缓存策略优化
 * 4. 安全头部设置
 */

import { defineMiddleware } from 'astro:middleware';
import { canonicalPath } from './utils/canonical';

export const onRequest = defineMiddleware(async (context, next) => {
  const { url, request } = context;
  
  // ============================================
  // 1. URL规范化重定向（301永久重定向）
  // ============================================
  const normalized = canonicalPath(url.pathname);
  
  if (url.pathname !== normalized) {
    console.log(`[SEO] 301重定向: ${url.pathname} -> ${normalized}`);
    return Response.redirect(
      new URL(normalized + url.search, url.origin), 
      301  // 永久重定向，告诉搜索引擎这是规范URL
    );
  }
  
  // ============================================
  // 2. 处理响应
  // ============================================
  const response = await next();
  const contentType = response.headers.get('Content-Type') || '';
  
  // ============================================
  // 3. 生产环境：移除noindex头部
  // ============================================
  // ⚠️ 非常重要：Astro SSR在某些情况下会自动添加noindex
  // 这会导致页面不被搜索引擎索引
  if (process.env.NODE_ENV === 'production') {
    response.headers.delete('X-Robots-Tag');
  }
  
  // ============================================
  // 4. 缓存策略优化
  // ============================================
  
  // HTML页面：短缓存 + stale-while-revalidate
  // 允许浏览器在重新验证时使用过期内容
  if (contentType.includes('text/html')) {
    response.headers.set(
      'Cache-Control', 
      'public, max-age=600, stale-while-revalidate=86400'
    );
  }
  
  // 静态资源：长缓存 + immutable
  // JS和CSS文件通常带有hash，可以永久缓存
  else if (contentType.includes('javascript') || contentType.includes('css')) {
    response.headers.set(
      'Cache-Control', 
      'public, max-age=31536000, immutable'
    );
  }
  
  // 图片资源：长缓存
  else if (contentType.includes('image/')) {
    response.headers.set(
      'Cache-Control', 
      'public, max-age=2592000'  // 30天
    );
  }
  
  // API端点：短缓存
  else if (url.pathname.startsWith('/api/')) {
    response.headers.set(
      'Cache-Control', 
      'public, max-age=300'  // 5分钟
    );
  }
  
  // ============================================
  // 5. 安全头部设置
  // ============================================
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // CSP（内容安全策略）- 可根据需要调整
  // response.headers.set(
  //   'Content-Security-Policy',
  //   "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data: https:; connect-src 'self' https://localhost:8090;"
  // );
  
  // ============================================
  // 6. SEO相关头部
  // ============================================
  // 添加Vary头，告诉CDN根据这些头缓存不同版本
  if (contentType.includes('text/html')) {
    response.headers.set('Vary', 'Accept-Encoding, Accept-Language');
  }
  
  return response;
});

