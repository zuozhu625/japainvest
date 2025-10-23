/**
 * API Client for Financial Insight JP Backend
 * 
 * 前后端API对接客户端
 */

const API_BASE_URL = import.meta.env.PUBLIC_API_URL || 'http://localhost:8090';
const API_VERSION = 'v1';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  meta?: {
    timestamp: string;
  };
}

interface Article {
  id: string;
  title: string;
  content: string;
  summary?: string;
  slug: string;
  category: string;
  subcategory?: string;
  language: string;
  status: string;
  featured: boolean;
  viewCount: number;
  imageUrl?: string;
  imageAlt?: string;
  marketTrend?: string;
  priceTarget?: number;
  riskLevel?: string;
  readingTime?: number;
  author: {
    id: string;
    name: string;
    avatar?: string;
    title?: string;
    verified: boolean;
  };
  tags: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface Analysis {
  id: string;
  title: string;
  content: string;
  summary?: string;
  type: string;
  symbol: string;
  symbolName: string;
  recommendation?: string;
  priceTarget?: number;
  currentPrice?: number;
  confidence?: number;
  riskLevel?: string;
  viewCount: number;
  author?: {
    id: string;
    name: string;
    avatar?: string;
    title?: string;
    verified: boolean;
  };
  publishedAt?: string;
  createdAt: string;
}

interface ArticleQuery {
  page?: number;
  limit?: number;
  category?: string;
  status?: string;
  featured?: boolean;
  authorId?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface AnalysisQuery {
  page?: number;
  limit?: number;
  type?: string;
  symbol?: string;
  recommendation?: string;
  status?: string;
  featured?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = `${baseUrl}/api/${API_VERSION}`;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP Error: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error(`API Request Error [${endpoint}]:`, error);
      throw error;
    }
  }

  // ========== 文章相关 API ==========

  /**
   * 获取文章列表
   */
  async getArticles(query: ArticleQuery = {}): Promise<ApiResponse<Article[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });

    const queryString = params.toString();
    const endpoint = `/articles${queryString ? `?${queryString}` : ''}`;
    
    return this.request<Article[]>(endpoint);
  }

  /**
   * 获取单篇文章（通过ID或slug）
   */
  async getArticle(idOrSlug: string): Promise<ApiResponse<Article>> {
    return this.request<Article>(`/articles/${idOrSlug}`);
  }

  /**
   * 获取热门文章
   */
  async getPopularArticles(limit: number = 10, category?: string): Promise<ApiResponse<Article[]>> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (category) params.append('category', category);
    
    return this.request<Article[]>(`/articles/popular?${params.toString()}`);
  }

  /**
   * 获取特色文章
   */
  async getFeaturedArticles(limit: number = 10, category?: string): Promise<ApiResponse<Article[]>> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (category) params.append('category', category);
    
    return this.request<Article[]>(`/articles/featured?${params.toString()}`);
  }

  /**
   * 搜索文章
   */
  async searchArticles(query: string, options: Partial<ArticleQuery> = {}): Promise<ApiResponse<Article[]>> {
    const params = new URLSearchParams({ q: query, ...options as any });
    
    return this.request<Article[]>(`/articles/search?${params.toString()}`);
  }

  /**
   * 增加文章浏览量
   */
  async incrementArticleView(id: string): Promise<ApiResponse<{ message: string }>> {
    return this.request<{ message: string }>(`/articles/${id}/view`, {
      method: 'POST',
    });
  }

  // ========== 分析相关 API ==========

  /**
   * 获取分析报告列表
   */
  async getAnalyses(query: AnalysisQuery = {}): Promise<ApiResponse<Analysis[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });

    const queryString = params.toString();
    const endpoint = `/analysis${queryString ? `?${queryString}` : ''}`;
    
    return this.request<Analysis[]>(endpoint);
  }

  /**
   * 获取单个分析报告
   */
  async getAnalysis(id: string): Promise<ApiResponse<Analysis>> {
    return this.request<Analysis>(`/analysis/${id}`);
  }

  /**
   * 根据符号获取分析报告
   */
  async getAnalysesBySymbol(
    symbol: string,
    options: Partial<AnalysisQuery> = {}
  ): Promise<ApiResponse<Analysis[]>> {
    const params = new URLSearchParams(options as any);
    
    return this.request<Analysis[]>(`/analysis/symbol/${symbol}?${params.toString()}`);
  }

  /**
   * 获取热门分析
   */
  async getPopularAnalyses(limit: number = 10, type?: string): Promise<ApiResponse<Analysis[]>> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (type) params.append('type', type);
    
    return this.request<Analysis[]>(`/analysis/popular?${params.toString()}`);
  }

  /**
   * 获取最新分析
   */
  async getLatestAnalyses(limit: number = 10, type?: string): Promise<ApiResponse<Analysis[]>> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (type) params.append('type', type);
    
    return this.request<Analysis[]>(`/analysis/latest?${params.toString()}`);
  }

  /**
   * 增加分析浏览量
   */
  async incrementAnalysisView(id: string): Promise<ApiResponse<{ message: string }>> {
    return this.request<{ message: string }>(`/analysis/${id}/view`, {
      method: 'POST',
    });
  }

  // ========== 作者相关 API ==========

  /**
   * 获取作者信息
   */
  async getAuthor(id: string): Promise<ApiResponse<any>> {
    return this.request<any>(`/authors/${id}`);
  }

  /**
   * 获取作者列表
   */
  async getAuthors(page: number = 1, limit: number = 20): Promise<ApiResponse<any[]>> {
    return this.request<any[]>(`/authors?page=${page}&limit=${limit}`);
  }

  // ========== 标签相关 API ==========

  /**
   * 获取标签列表
   */
  async getTags(): Promise<ApiResponse<any[]>> {
    return this.request<any[]>('/tags');
  }

  // ========== 健康检查 ==========

  /**
   * 检查后端API健康状态
   */
  async healthCheck(): Promise<ApiResponse<any>> {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      return await response.json();
    } catch (error) {
      console.error('Health check failed:', error);
      throw error;
    }
  }
}

// 导出单例实例
export const apiClient = new ApiClient();

// 导出类型
export type { Article, Analysis, ArticleQuery, AnalysisQuery, ApiResponse };

// 导出便捷函数
export const {
  getArticles,
  getArticle,
  getPopularArticles,
  getFeaturedArticles,
  searchArticles,
  incrementArticleView,
  getAnalyses,
  getAnalysis,
  getAnalysesBySymbol,
  getPopularAnalyses,
  getLatestAnalyses,
  incrementAnalysisView,
  getAuthor,
  getAuthors,
  getTags,
  healthCheck,
} = apiClient;

export default apiClient;

