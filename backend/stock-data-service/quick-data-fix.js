#!/usr/bin/env node

/**
 * 快速数据修复脚本
 * 功能:
 * 1. 快速检测和修复关键数据问题
 * 2. 补充缺失的实时数据
 * 3. 修复损坏的数据记录
 * 4. 生成简要修复报告
 */

import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import SimpleMultiMarketService from './services/SimpleMultiMarketService.js';
import logger from './logger.js';
import moment from 'moment-timezone';

// 加载环境变量
dotenv.config();

class QuickDataFixService {
  constructor() {
    this.prisma = new PrismaClient();
    this.multiMarketService = new SimpleMultiMarketService();
    this.fixStats = {
      startTime: new Date(),
      totalFixed: 0,
      totalFailed: 0,
      markets: {}
    };
    
    // 核心股票配置 - 只修复最重要的股票
    this.coreStocks = {
      US: ['AAPL', 'MSFT', 'GOOGL', 'TSLA', 'AMZN', 'NVDA', 'META'],
      JP: ['7203', '6758', '9984', '6861', '8306'],
      HK: ['0700', '0005', '1299', '0939', '1398'],
      CN: ['000001', '000002', '002415', '300750', '600036']
    };
  }

  /**
   * 快速修复主流程
   */
  async runQuickFix() {
    try {
      logger.info('🚀 开始快速数据修复...');
      
      // 1. 快速检测问题
      await this.quickDetect();
      
      // 2. 修复实时数据
      await this.fixRealTimeData();
      
      // 3. 修复关键历史数据
      await this.fixCriticalHistory();
      
      // 4. 生成简要报告
      this.generateQuickReport();
      
      logger.info('✅ 快速数据修复完成!');
      
    } catch (error) {
      logger.error('❌ 快速修复失败:', error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  /**
   * 快速检测问题
   */
  async quickDetect() {
    logger.info('🔍 快速检测数据问题...');
    
    for (const [market, symbols] of Object.entries(this.coreStocks)) {
      this.fixStats.markets[market] = { fixed: 0, failed: 0, issues: [] };
      
      logger.info(`📊 检测 ${market} 市场...`);
      
      for (const symbol of symbols) {
        try {
          // 检查快照数据
          const snapshotTable = this.getSnapshotTable(market);
          if (snapshotTable) {
            const latestSnapshot = await snapshotTable.findFirst({
              where: { symbol },
              orderBy: { updatedAt: 'desc' }
            });
            
            if (!latestSnapshot) {
              this.fixStats.markets[market].issues.push(`${symbol}: 缺少快照数据`);
            } else {
              // 检查是否过期（超过2小时）
              const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
              if (latestSnapshot.updatedAt < twoHoursAgo) {
                this.fixStats.markets[market].issues.push(`${symbol}: 快照数据过期`);
              }
            }
          }
          
        } catch (error) {
          logger.error(`❌ 检测 ${market} ${symbol} 失败:`, error.message);
        }
      }
      
      const issueCount = this.fixStats.markets[market].issues.length;
      logger.info(`✅ ${market} 检测完成: ${issueCount} 个问题`);
    }
  }

  /**
   * 修复实时数据
   */
  async fixRealTimeData() {
    logger.info('🔧 修复实时数据...');
    
    for (const [market, symbols] of Object.entries(this.coreStocks)) {
      logger.info(`📊 修复 ${market} 实时数据...`);
      
      try {
        const marketService = this.multiMarketService.getService(market);
        
        for (const symbol of symbols) {
          try {
            // 获取实时数据
            const realTimeData = await marketService.fetchRealTimeData(symbol);
            
            if (realTimeData) {
              // 保存快照数据
              await marketService.saveStockSnapshot(realTimeData);
              logger.info(`✅ ${market} ${symbol} 实时数据已修复`);
              this.fixStats.markets[market].fixed++;
              this.fixStats.totalFixed++;
            } else {
              logger.warn(`⚠️ ${market} ${symbol} 无法获取实时数据`);
              this.fixStats.markets[market].failed++;
              this.fixStats.totalFailed++;
            }
            
            // 避免API限制
            await new Promise(resolve => setTimeout(resolve, 500));
            
          } catch (error) {
            logger.error(`❌ ${market} ${symbol} 实时数据修复失败:`, error.message);
            this.fixStats.markets[market].failed++;
            this.fixStats.totalFailed++;
          }
        }
        
      } catch (error) {
        logger.error(`❌ ${market} 实时数据修复失败:`, error.message);
      }
    }
  }

  /**
   * 修复关键历史数据
   */
  async fixCriticalHistory() {
    logger.info('🔧 修复关键历史数据...');
    
    for (const [market, symbols] of Object.entries(this.coreStocks)) {
      logger.info(`📊 修复 ${market} 历史数据...`);
      
      try {
        const marketService = this.multiMarketService.getService(market);
        
        for (const symbol of symbols) {
          try {
            // 获取最近3天的历史数据
            const historicalData = await marketService.fetchHistoricalData(symbol, '3d', 'd');
            
            if (historicalData && historicalData.klines.length > 0) {
              // 保存K线数据
              await marketService.saveStockKlines(historicalData, '1d');
              
              // 如果数据足够，计算技术指标
              if (historicalData.klines.length >= 20) {
                await marketService.calculateAndSaveTechnicals(historicalData);
              }
              
              logger.info(`✅ ${market} ${symbol} 历史数据已修复`);
              this.fixStats.markets[market].fixed++;
              this.fixStats.totalFixed++;
            } else {
              logger.warn(`⚠️ ${market} ${symbol} 无法获取历史数据`);
              this.fixStats.markets[market].failed++;
              this.fixStats.totalFailed++;
            }
            
            // 避免API限制
            await new Promise(resolve => setTimeout(resolve, 500));
            
          } catch (error) {
            logger.error(`❌ ${market} ${symbol} 历史数据修复失败:`, error.message);
            this.fixStats.markets[market].failed++;
            this.fixStats.totalFailed++;
          }
        }
        
      } catch (error) {
        logger.error(`❌ ${market} 历史数据修复失败:`, error.message);
      }
    }
  }

  /**
   * 获取快照表
   */
  getSnapshotTable(market) {
    const tableMap = {
      US: 'factUsStockSnapshot',
      JP: 'factJpStockSnapshot',
      HK: 'factHkStockSnapshot',
      CN: 'factCnStockSnapshot'
    };
    
    const tableName = tableMap[market];
    return tableName ? this.prisma[tableName] : null;
  }

  /**
   * 生成简要报告
   */
  generateQuickReport() {
    const endTime = new Date();
    const duration = endTime - this.fixStats.startTime;
    
    logger.info('\n📊 快速修复报告:');
    logger.info('='.repeat(40));
    logger.info(`修复时间: ${Math.round(duration / 1000)} 秒`);
    logger.info(`总修复成功: ${this.fixStats.totalFixed} 个`);
    logger.info(`总修复失败: ${this.fixStats.totalFailed} 个`);
    
    for (const [market, stats] of Object.entries(this.fixStats.markets)) {
      logger.info(`${market}: 成功 ${stats.fixed} 个, 失败 ${stats.failed} 个`);
      if (stats.issues.length > 0) {
        logger.info(`  问题: ${stats.issues.join(', ')}`);
      }
    }
    
    logger.info('='.repeat(40));
  }

  /**
   * 清理资源
   */
  async cleanup() {
    try {
      await this.prisma.$disconnect();
      await this.multiMarketService.cleanup();
      logger.info('✅ 资源清理完成');
    } catch (error) {
      logger.error('❌ 资源清理失败:', error);
    }
  }
}

// 主函数
async function main() {
  const quickFixService = new QuickDataFixService();
  
  try {
    await quickFixService.runQuickFix();
    process.exit(0);
  } catch (error) {
    logger.error('❌ 快速修复失败:', error);
    process.exit(1);
  }
}

// 运行快速修复
main().catch(error => {
  logger.error('❌ 程序异常:', error);
  process.exit(1);
});
