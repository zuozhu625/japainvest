/**
 * 智能体基类
 * 统一所有智能体的通用功能：
 * - LangChain配置管理
 * - LLM初始化
 * - AI响应解析
 * - 报告验证
 * - 错误处理
 * - 资源清理
 */

import { ChatOpenAI } from '@langchain/openai';
import { LangChainConfig } from '../../config/langchain.config.js';
import moment from 'moment-timezone';

class BaseAgent {
  constructor(config = {}) {
    // 初始化 LangChain 配置
    this.langchainConfig = new LangChainConfig();
    const deepseekConfig = this.langchainConfig.getConfig().deepseek;
    
    // 合并配置
    this.config = this.mergeConfig(config, deepseekConfig);
    
    // 初始化 LLM
    this.llm = this.initializeLLM(deepseekConfig);
    
    // 初始化状态
    this.initialized = false;
    this.lastError = null;
  }

  /**
   * 合并配置
   */
  mergeConfig(customConfig, deepseekConfig) {
    return {
      // DeepSeek 配置
      deepseekConfig,
      
      // 输出配置
      outputLanguage: customConfig.outputLanguage || 'ja',
      dateFormat: customConfig.dateFormat || 'YYYY年M月D日（ddd）HH:mm [JST]',  // [JST] 作为字面量
      timezone: customConfig.timezone || 'Asia/Tokyo',
      
      // 作者池
      authorPool: customConfig.authorPool || [
        '田中 太郎', '佐藤 花子', '鈴木 一郎', '高橋 美咲',
        '山田 健太', '伊藤 由美', '渡辺 正雄', '中村 真理',
        '小林 直樹', '加藤 恵子', '吉田 慎一', '山本 優子'
      ],
      
      // 自定义配置
      ...customConfig
    };
  }

  /**
   * 初始化 LLM
   */
  initializeLLM(deepseekConfig) {
    return new ChatOpenAI({
      openAIApiKey: deepseekConfig.apiKey,
      modelName: deepseekConfig.model,
      temperature: deepseekConfig.temperature,
      maxTokens: deepseekConfig.maxTokens,
      configuration: {
        baseURL: deepseekConfig.baseURL
      }
    });
  }

  /**
   * 初始化智能体（子类重写）
   */
  async initialize() {
    try {
      console.log(`🔧 初始化${this.constructor.name}...`);
      
      // 验证AI连接
      await this.validateAIConnection();
      
      this.initialized = true;
      console.log(`✅ ${this.constructor.name}初始化完成`);
    } catch (error) {
      console.error(`❌ ${this.constructor.name}初始化失败:`, error);
      this.lastError = error;
      throw error;
    }
  }

  /**
   * 验证AI模型连接
   */
  async validateAIConnection() {
    try {
      const testResponse = await this.llm.invoke('Hello, this is a connection test.');
      
      if (!testResponse || !testResponse.content) {
        throw new Error('AI模型响应无效');
      }
      
      console.log('✅ AI模型连接正常');
      return true;
    } catch (error) {
      console.error('❌ AI模型连接失败:', error);
      throw new Error(`AI模型连接失败: ${error.message}`);
    }
  }

  /**
   * 统一的AI响应解析方法
   */
  parseAIResponse(content) {
    try {
      // 1. 尝试直接解析
      try {
        return JSON.parse(content);
      } catch(e) {}
      
      // 2. 尝试提取 JSON code block
      try {
        const jsonBlockMatch = content.match(/```json\s*(\{[\s\S]*?\})\s*```/);
        if (jsonBlockMatch) {
          return JSON.parse(jsonBlockMatch[1]);
        }
      } catch(e) {}
      
      // 3. 尝试提取任意 JSON 对象
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      } catch(e) {}
      
      // 4. 解析失败，抛出错误
      throw new Error('无法从AI响应中提取有效JSON');
      
    } catch (error) {
      console.error('❌ AI响应解析失败:', error);
      throw error;
    }
  }

  /**
   * 统一的报告验证方法
   */
  validateReport(report) {
    try {
      // 基本字段验证
      const requiredFields = ['title', 'summary', 'content', 'author'];
      const missingFields = requiredFields.filter(field => !report[field]);
      
      if (missingFields.length > 0) {
        throw new Error(`报告缺少必需字段: ${missingFields.join(', ')}`);
      }

      // content字段特殊处理（可以是字符串或对象）
      if (typeof report.content === 'object') {
        report.content = JSON.stringify(report.content, null, 2);
      }

      // 内容长度验证
      const minContentLength = this.config.minContentLength || 300;
      if (report.content.length < minContentLength) {
        console.warn(`⚠️ 报告内容较短(${report.content.length}字符)，建议至少${minContentLength}字符`);
      }

      // 日语内容验证
      const hasJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(report.content);
      if (!hasJapanese) {
        console.warn('⚠️ 警告: 报告内容可能不包含日语字符');
      }

      console.log('✅ 报告质量验证通过');
      return true;

    } catch (error) {
      console.error('❌ 报告质量验证失败:', error);
      throw error;
    }
  }

  /**
   * 确保报告包含必需字段
   */
  ensureReportFields(report, defaultTitle, defaultSummary) {
    const randomAuthor = this.getRandomAuthor();
    const timestamp = moment().tz(this.config.timezone).format();

    return {
      title: report.title || defaultTitle,
      summary: report.summary || defaultSummary,
      content: report.content || '分析内容生成中...',
      author: report.author || randomAuthor,
      timestamp: report.timestamp || timestamp,
      analysisTime: report.analysisTime || moment().tz(this.config.timezone).format(this.config.dateFormat)
    };
  }

  /**
   * 获取随机作者
   */
  getRandomAuthor() {
    const authors = this.config.authorPool;
    return authors[Math.floor(Math.random() * authors.length)];
  }

  /**
   * 格式化日期
   */
  formatDate(date, format = null) {
    return moment(date).tz(this.config.timezone).format(format || this.config.dateFormat);
  }

  /**
   * 生成默认报告（子类可重写）
   */
  generateDefaultReport(title, summary, content) {
    return {
      title: title || '分析报告',
      summary: summary || '分析摘要',
      content: content || '分析内容',
      author: this.getRandomAuthor(),
      timestamp: moment().tz(this.config.timezone).format(),
      analysisTime: this.formatDate(new Date())
    };
  }

  /**
   * 生成错误报告
   */
  generateErrorReport(date, error) {
    const formattedDate = this.formatDate(date);
    const author = this.getRandomAuthor();

    return {
      title: `${formattedDate}：システムエラーにより分析中断`,
      summary: `${formattedDate}の分析において、システムエラーが発生しました。技術チームが問題の解決に取り組んでおります。`,
      content: `## システムエラー報告\n\n${formattedDate}の分析を実行中に以下のエラーが発生しました：\n\n**エラー詳細**: ${error.message}\n\n**発生時刻**: ${moment().tz(this.config.timezone).format('YYYY-MM-DD HH:mm:ss')}\n\n**対応状況**: 技術チームがシステムの復旧作業を行っております。正常な分析結果は次回の更新時に提供予定です。\n\n---\n\n本レポートは情報提供であり、投資助言ではありません。`,
      author,
      timestamp: moment().tz(this.config.timezone).format(),
      analysisTime: formattedDate
    };
  }

  /**
   * 资源清理（子类重写）
   */
  async cleanup() {
    console.log(`🧹 ${this.constructor.name} 资源清理完成`);
  }

  /**
   * 获取智能体状态
   */
  getStatus() {
    return {
      name: this.constructor.name,
      version: '2.0.0',
      status: this.initialized ? 'ready' : 'not_initialized',
      lastError: this.lastError ? this.lastError.message : null,
      config: {
        outputLanguage: this.config.outputLanguage,
        timezone: this.config.timezone
      },
      lastUpdate: moment().tz(this.config.timezone).format()
    };
  }

  /**
   * 健康检查
   */
  async healthCheck() {
    try {
      const aiHealthy = await this.validateAIConnection();
      
      return {
        status: 'healthy',
        timestamp: moment().tz(this.config.timezone).format(),
        checks: {
          initialized: this.initialized,
          ai: aiHealthy ? 'healthy' : 'error'
        }
      };
    } catch (error) {
      return {
        status: 'error',
        timestamp: moment().tz(this.config.timezone).format(),
        error: error.message,
        checks: {
          initialized: this.initialized,
          ai: 'error'
        }
      };
    }
  }
}

export default BaseAgent;

