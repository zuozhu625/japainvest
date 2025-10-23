/**
 * LangChain 主配置文件
 * 用于配置 LangChain 的核心设置和参数
 */

import { ChatOpenAI } from '@langchain/openai';
import { ConversationChain } from 'langchain/chains';
import { BufferMemory } from 'langchain/memory';

class LangChainConfig {
  constructor() {
    this.config = {
      // DeepSeek 配置
      deepseek: {
        apiKey: process.env.DEEPSEEK_API_KEY || 'sk-0347bcab50974f16b30f8c86216253a7',
        model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
        temperature: parseFloat(process.env.DEEPSEEK_TEMPERATURE) || 0.7,
        maxTokens: parseInt(process.env.DEEPSEEK_MAX_TOKENS) || 4000,
        streaming: process.env.DEEPSEEK_STREAMING === 'true',
        baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1'
      },
      
      // LangChain 配置
      langchain: {
        tracing: process.env.LANGCHAIN_TRACING === 'true',
        apiKey: process.env.LANGCHAIN_API_KEY,
        project: process.env.LANGCHAIN_PROJECT || 'japan-financial-ai'
      },
      
      // 分析配置
      analysis: {
        maxRetries: parseInt(process.env.ANALYSIS_MAX_RETRIES) || 3,
        timeout: parseInt(process.env.ANALYSIS_TIMEOUT) || 30000,
        batchSize: parseInt(process.env.ANALYSIS_BATCH_SIZE) || 5
      },
      
      // 记忆配置
      memory: {
        maxTokenLimit: parseInt(process.env.MEMORY_MAX_TOKENS) || 2000,
        returnMessages: true,
        inputKey: 'input',
        outputKey: 'output'
      }
    };
    
    this.initializeModels();
  }

  /**
   * 初始化 AI 模型
   */
  initializeModels() {
    try {
      // 主要分析模型 - DeepSeek V3.1
      this.models = {
        analysis: new ChatOpenAI({
          openAIApiKey: this.config.deepseek.apiKey,
          modelName: 'deepseek-chat',
          temperature: this.config.deepseek.temperature,
          maxTokens: this.config.deepseek.maxTokens,
          streaming: this.config.deepseek.streaming,
          configuration: {
            baseURL: this.config.deepseek.baseURL
          }
        }),
        
        // 快速分析模型
        quick: new ChatOpenAI({
          openAIApiKey: this.config.deepseek.apiKey,
          modelName: 'deepseek-chat',
          temperature: 0.3,
          maxTokens: 1000,
          configuration: {
            baseURL: this.config.deepseek.baseURL
          }
        }),
        
        // 深度分析模型
        deep: new ChatOpenAI({
          openAIApiKey: this.config.deepseek.apiKey,
          modelName: 'deepseek-chat',
          temperature: 0.1,
          maxTokens: 4000,
          configuration: {
            baseURL: this.config.deepseek.baseURL
          }
        })
      };
      
      console.log('✅ DeepSeek V3.1 模型初始化成功');
    } catch (error) {
      console.error('❌ LangChain 模型初始化失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取配置
   */
  getConfig() {
    return this.config;
  }

  /**
   * 获取模型
   */
  getModel(type = 'analysis') {
    return this.models[type] || this.models.analysis;
  }

  /**
   * 获取所有模型
   */
  getModels() {
    return this.models;
  }

  /**
   * 创建记忆实例
   */
  createMemory() {
    return new BufferMemory({
      maxTokenLimit: this.config.memory.maxTokenLimit,
      returnMessages: this.config.memory.returnMessages,
      inputKey: this.config.memory.inputKey,
      outputKey: this.config.memory.outputKey
    });
  }

  /**
   * 验证配置
   */
  validateConfig() {
    const required = ['OPENAI_API_KEY'];
    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
      throw new Error(`缺少必需的环境变量: ${missing.join(', ')}`);
    }
    
    return true;
  }
}

export { LangChainConfig };
