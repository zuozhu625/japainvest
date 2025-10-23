/**
 * URL规范化工具
 * 统一URL格式，消除301跳转和URL变体
 * 
 * 参考自：SEO优化终极指南 v3.0
 * 避免URL大小写和尾斜杠混乱问题
 */

// 历史路径映射（旧 → 新）
// 如果将来有URL变更，在这里添加重定向规则
const REDIRECTS_MAP: Record<string, string> = {
  // 加密货币相关
  '/Crypto-News': '/crypto-news',
  '/Crypto-News/': '/crypto-news',
  '/CryptoNews': '/crypto-news',
  '/Crypto-Analysis': '/crypto-individual',
  '/Crypto-Analysis/': '/crypto-individual',
  '/Crypto-Expert': '/crypto-expert-insight',
  '/Crypto-Expert/': '/crypto-expert-insight',
  
  // 股票相关
  '/Stock-News': '/stocks-news',
  '/Stock-News/': '/stocks-news',
  '/StockNews': '/stocks-news',
  '/Stock-Analysis': '/stock-individual',
  '/Stock-Analysis/': '/stock-individual',
  '/Stock-Expert': '/stock-expert-insight',
  '/Stock-Expert/': '/stock-expert-insight',
  
  // 问答相关
  '/Crypto-QA': '/crypto-qa',
  '/Crypto-QA/': '/crypto-qa',
  '/Stock-QA': '/stock-qa',
  '/Stock-QA/': '/stock-qa',
};

/**
 * 规范化路径
 * @param path - 原始路径
 * @returns 规范化后的路径
 */
export function canonicalPath(path: string): string {
  if (!path) return '/';
  
  // 去除查询参数和hash
  let [pathname] = path.split(/[?#]/);
  
  // 去除尾斜杠（除了根路径）
  if (pathname !== '/' && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  
  // 检查历史路径映射
  if (REDIRECTS_MAP[pathname]) {
    pathname = REDIRECTS_MAP[pathname];
  }
  
  // 转换为小写
  pathname = pathname.toLowerCase();
  
  return pathname;
}

/**
 * 生成规范URL（完整URL）
 * @param path - 路径
 * @param baseUrl - 基础URL（默认为生产域名）
 * @returns 完整的规范URL
 */
export function canonicalUrl(path: string, baseUrl: string = 'https://japainvest.site'): string {
  const normalizedPath = canonicalPath(path);
  const cleanBaseUrl = baseUrl.replace(/\/$/, '');
  return `${cleanBaseUrl}${normalizedPath}`;
}

/**
 * 检查URL是否需要重定向
 * @param originalPath - 原始路径
 * @returns 如果需要重定向则返回新路径，否则返回null
 */
export function getRedirectPath(originalPath: string): string | null {
  const normalized = canonicalPath(originalPath);
  
  // 如果规范化后的路径与原始路径不同，则需要重定向
  if (originalPath !== normalized) {
    return normalized;
  }
  
  return null;
}

/**
 * 生成面包屑路径
 * @param path - 当前路径
 * @returns 面包屑数组
 */
export function getBreadcrumbs(path: string): Array<{ name: string; url: string }> {
  const normalized = canonicalPath(path);
  const segments = normalized.split('/').filter(Boolean);
  
  const breadcrumbs: Array<{ name: string; url: string }> = [
    { name: 'ホーム', url: '/' }
  ];
  
  // 路径名称映射（日语）
  const nameMap: Record<string, string> = {
    'crypto-news': '暗号通貨ニュース',
    'stocks-news': '株式ニュース',
    'crypto-individual': '暗号通貨分析',
    'stock-individual': '個別株分析',
    'crypto-expert-insight': '暗号通貨専門家解読',
    'stock-expert-insight': '株式専門家解読',
    'crypto-qa': '暗号通貨Q&A',
    'stock-qa': '株式Q&A',
  };
  
  let currentPath = '';
  segments.forEach((segment, index) => {
    currentPath += `/${segment}`;
    
    // 如果是最后一个segment且是ID，跳过
    if (index === segments.length - 1 && /^[a-z0-9-]+$/i.test(segment) && segment.length > 15) {
      return;
    }
    
    breadcrumbs.push({
      name: nameMap[segment] || segment,
      url: currentPath
    });
  });
  
  return breadcrumbs;
}

