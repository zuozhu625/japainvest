#!/usr/bin/env node

/**
 * 数据自动获取和修复脚本
 * 功能:
 * 1. 自动检测缺失的数据
 * 2. 修复损坏的数据
 * 3. 补充历史数据
 * 4. 验证数据完整性
 * 5. 生成修复报告
 */

import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import SimpleMultiMarketService from './services/SimpleMultiMarketService.js';
import logger from './logger.js';
import moment from 'moment-timezone';
import fs from 'fs';

// 加载环境变量
dotenv.config();

class DataAutoFixService {
  constructor() {
    this.prisma = new PrismaClient();
    this.multiMarketService = new SimpleMultiMarketService();
    this.fixReport = {
      startTime: new Date(),
      endTime: null,
      totalIssues: 0,
      fixedIssues: 0,
      failedFixes: 0,
      details: []
    };
    
    // 市场配置
    this.marketConfig = {
      US: {
        name: '美股',
        symbols: ['AAPL', 'MSFT', 'GOOGL', 'TSLA', 'AMZN', 'NVDA', 'META', 'NFLX', 'AMD', 'INTC', 'ADBE', 'CRM', 'ORCL', 'QCOM', 'AVGO'],
        snapshotTable: 'factUsStockSnapshot',
        dailyTable: 'factUsStockDaily',
        klineTable: 'factUsStockKline',
        technicalTable: 'factUsStockTechnical'
      },
      JP: {
        name: '日股',
        symbols: ['7203', '6758', '9984', '6861', '8306', '9432', '4063', '6367', '7974', '4519', '6098', '4755', '2914', '9983', '4661'],
        snapshotTable: 'factJpStockSnapshot',
        dailyTable: 'factJpStockDaily',
        klineTable: 'factJpStockKline',
        technicalTable: 'factJpStockTechnical'
      },
      HK: {
        name: '港股',
        symbols: ['0700', '0005', '1299', '0939', '1398', '3988', '0388', '2318', '1810', '0883', '1024', '2020', '1211', '0175', '0027'],
        snapshotTable: 'factHkStockSnapshot',
        dailyTable: 'factHkStockDaily',
        klineTable: 'factHkStockKline',
        technicalTable: 'factHkStockTechnical'
      },
      CN: {
        name: 'A股',
        symbols: ['000001', '000002', '002415', '002594', '300750', '300015', '000858', '002230', '300059', '000725', '600036', '600519', '000858', '002304', '300142'],
        snapshotTable: 'factCnStockSnapshot',
        dailyTable: 'factCnStockDaily',
        klineTable: 'factCnStockKline',
        technicalTable: 'factCnStockTechnical'
      }
    };
  }

  /**
   * 主修复流程
   */
  async runAutoFix() {
    try {
      logger.info('🚀 开始数据自动获取和修复...');
      
      // 1. 检测数据问题
      await this.detectDataIssues();
      
      // 2. 修复缺失的快照数据
      await this.fixMissingSnapshots();
      
      // 3. 修复缺失的日度数据
      await this.fixMissingDailyData();
      
      // 4. 修复缺失的K线数据
      await this.fixMissingKlineData();
      
      // 5. 修复缺失的技术指标
      await this.fixMissingTechnicalData();
      
      // 6. 验证数据完整性
      await this.validateDataIntegrity();
      
      // 7. 生成修复报告
      this.generateFixReport();
      
      logger.info('✅ 数据自动获取和修复完成!');
      
    } catch (error) {
      logger.error('❌ 数据修复失败:', error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  /**
   * 检测数据问题
   */
  async detectDataIssues() {
    logger.info('🔍 检测数据问题...');
    
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      logger.info(`📊 检测 ${config.name} 数据问题...`);
      
      try {
        // 检测快照数据
        const snapshotIssues = await this.detectSnapshotIssues(marketCode, config);
        
        // 检测日度数据
        const dailyIssues = await this.detectDailyIssues(marketCode, config);
        
        // 检测K线数据
        const klineIssues = await this.detectKlineIssues(marketCode, config);
        
        // 检测技术指标
        const technicalIssues = await this.detectTechnicalIssues(marketCode, config);
        
        const totalIssues = snapshotIssues + dailyIssues + klineIssues + technicalIssues;
        this.fixReport.totalIssues += totalIssues;
        
        logger.info(`✅ ${config.name} 检测完成: ${totalIssues} 个问题`);
        
      } catch (error) {
        logger.error(`❌ ${config.name} 检测失败:`, error.message);
      }
    }
  }

  /**
   * 检测快照数据问题
   */
  async detectSnapshotIssues(marketCode, config) {
    let issues = 0;
    
    try {
      const table = this.prisma[config.snapshotTable];
      if (!table) {
        logger.warn(`⚠️ ${config.name} 快照表不存在: ${config.snapshotTable}`);
        return 0;
      }
      
      // 检查每个股票是否有最新的快照数据
      for (const symbol of config.symbols) {
        const latestSnapshot = await table.findFirst({
          where: { symbol },
          orderBy: { updatedAt: 'desc' }
        });
        
        if (!latestSnapshot) {
          logger.warn(`⚠️ ${config.name} ${symbol} 缺少快照数据`);
          issues++;
        } else {
          // 检查数据是否过期（超过1小时）
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
          if (latestSnapshot.updatedAt < oneHourAgo) {
            logger.warn(`⚠️ ${config.name} ${symbol} 快照数据过期: ${latestSnapshot.updatedAt}`);
            issues++;
          }
        }
      }
      
    } catch (error) {
      logger.error(`❌ 检测 ${config.name} 快照数据失败:`, error.message);
    }
    
    return issues;
  }

  /**
   * 检测日度数据问题
   */
  async detectDailyIssues(marketCode, config) {
    let issues = 0;
    
    try {
      const table = this.prisma[config.dailyTable];
      if (!table) {
        logger.warn(`⚠️ ${config.name} 日度表不存在: ${config.dailyTable}`);
        return 0;
      }
      
      // 检查最近7天的数据
      const sevenDaysAgo = moment().subtract(7, 'days').format('YYYY-MM-DD');
      
      for (const symbol of config.symbols) {
        const recentData = await table.findMany({
          where: {
            symbol,
            date: {
              gte: sevenDaysAgo
            }
          },
          orderBy: { date: 'desc' }
        });
        
        if (recentData.length === 0) {
          logger.warn(`⚠️ ${config.name} ${symbol} 缺少最近7天的日度数据`);
          issues++;
        } else if (recentData.length < 5) {
          logger.warn(`⚠️ ${config.name} ${symbol} 最近7天日度数据不完整: ${recentData.length}/7`);
          issues++;
        }
      }
      
    } catch (error) {
      logger.error(`❌ 检测 ${config.name} 日度数据失败:`, error.message);
    }
    
    return issues;
  }

  /**
   * 检测K线数据问题
   */
  async detectKlineIssues(marketCode, config) {
    let issues = 0;
    
    try {
      const table = this.prisma[config.klineTable];
      if (!table) {
        logger.warn(`⚠️ ${config.name} K线表不存在: ${config.klineTable}`);
        return 0;
      }
      
      // 检查最近30天的K线数据
      const thirtyDaysAgo = moment().subtract(30, 'days').format('YYYY-MM-DD');
      
      for (const symbol of config.symbols) {
        const recentKlines = await table.findMany({
          where: {
            symbol,
            date: {
              gte: thirtyDaysAgo
            }
          },
          orderBy: { date: 'desc' }
        });
        
        if (recentKlines.length === 0) {
          logger.warn(`⚠️ ${config.name} ${symbol} 缺少最近30天的K线数据`);
          issues++;
        } else if (recentKlines.length < 20) {
          logger.warn(`⚠️ ${config.name} ${symbol} 最近30天K线数据不完整: ${recentKlines.length}/30`);
          issues++;
        }
      }
      
    } catch (error) {
      logger.error(`❌ 检测 ${config.name} K线数据失败:`, error.message);
    }
    
    return issues;
  }

  /**
   * 检测技术指标问题
   */
  async detectTechnicalIssues(marketCode, config) {
    let issues = 0;
    
    try {
      const table = this.prisma[config.technicalTable];
      if (!table) {
        logger.warn(`⚠️ ${config.name} 技术指标表不存在: ${config.technicalTable}`);
        return 0;
      }
      
      // 检查最近7天的技术指标
      const sevenDaysAgo = moment().subtract(7, 'days').format('YYYY-MM-DD');
      
      for (const symbol of config.symbols) {
        const recentTechnicals = await table.findMany({
          where: {
            symbol,
            date: {
              gte: sevenDaysAgo
            }
          },
          orderBy: { date: 'desc' }
        });
        
        if (recentTechnicals.length === 0) {
          logger.warn(`⚠️ ${config.name} ${symbol} 缺少最近7天的技术指标`);
          issues++;
        }
      }
      
    } catch (error) {
      logger.error(`❌ 检测 ${config.name} 技术指标失败:`, error.message);
    }
    
    return issues;
  }

  /**
   * 修复缺失的快照数据
   */
  async fixMissingSnapshots() {
    logger.info('🔧 修复缺失的快照数据...');
    
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      logger.info(`📊 修复 ${config.name} 快照数据...`);
      
      try {
        const marketService = this.multiMarketService.getService(marketCode);
        
        for (const symbol of config.symbols) {
          try {
            // 获取实时数据
            const realTimeData = await marketService.fetchRealTimeData(symbol);
            
            if (realTimeData) {
              // 保存快照数据
              await marketService.saveStockSnapshot(realTimeData);
              logger.info(`✅ ${config.name} ${symbol} 快照数据已修复`);
              this.fixReport.fixedIssues++;
            } else {
              logger.warn(`⚠️ ${config.name} ${symbol} 无法获取实时数据`);
              this.fixReport.failedFixes++;
            }
            
            // 避免API限制
            await new Promise(resolve => setTimeout(resolve, 1000));
            
          } catch (error) {
            logger.error(`❌ ${config.name} ${symbol} 快照修复失败:`, error.message);
            this.fixReport.failedFixes++;
          }
        }
        
      } catch (error) {
        logger.error(`❌ ${config.name} 快照修复失败:`, error.message);
      }
    }
  }

  /**
   * 修复缺失的日度数据
   */
  async fixMissingDailyData() {
    logger.info('🔧 修复缺失的日度数据...');
    
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      logger.info(`📊 修复 ${config.name} 日度数据...`);
      
      try {
        const marketService = this.multiMarketService.getService(marketCode);
        
        for (const symbol of config.symbols) {
          try {
            // 获取最近7天的历史数据
            const historicalData = await marketService.fetchHistoricalData(symbol, '7d', 'd');
            
            if (historicalData && historicalData.klines.length > 0) {
              // 保存日度数据
              await marketService.saveStockKlines(historicalData, '1d');
              logger.info(`✅ ${config.name} ${symbol} 日度数据已修复`);
              this.fixReport.fixedIssues++;
            } else {
              logger.warn(`⚠️ ${config.name} ${symbol} 无法获取历史数据`);
              this.fixReport.failedFixes++;
            }
            
            // 避免API限制
            await new Promise(resolve => setTimeout(resolve, 1000));
            
          } catch (error) {
            logger.error(`❌ ${config.name} ${symbol} 日度数据修复失败:`, error.message);
            this.fixReport.failedFixes++;
          }
        }
        
      } catch (error) {
        logger.error(`❌ ${config.name} 日度数据修复失败:`, error.message);
      }
    }
  }

  /**
   * 修复缺失的K线数据
   */
  async fixMissingKlineData() {
    logger.info('🔧 修复缺失的K线数据...');
    
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      logger.info(`📊 修复 ${config.name} K线数据...`);
      
      try {
        const marketService = this.multiMarketService.getService(marketCode);
        
        for (const symbol of config.symbols) {
          try {
            // 获取最近30天的历史数据
            const historicalData = await marketService.fetchHistoricalData(symbol, '30d', 'd');
            
            if (historicalData && historicalData.klines.length > 0) {
              // 保存K线数据
              await marketService.saveStockKlines(historicalData, '1d');
              logger.info(`✅ ${config.name} ${symbol} K线数据已修复`);
              this.fixReport.fixedIssues++;
            } else {
              logger.warn(`⚠️ ${config.name} ${symbol} 无法获取K线数据`);
              this.fixReport.failedFixes++;
            }
            
            // 避免API限制
            await new Promise(resolve => setTimeout(resolve, 1000));
            
          } catch (error) {
            logger.error(`❌ ${config.name} ${symbol} K线数据修复失败:`, error.message);
            this.fixReport.failedFixes++;
          }
        }
        
      } catch (error) {
        logger.error(`❌ ${config.name} K线数据修复失败:`, error.message);
      }
    }
  }

  /**
   * 修复缺失的技术指标
   */
  async fixMissingTechnicalData() {
    logger.info('🔧 修复缺失的技术指标...');
    
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      logger.info(`📊 修复 ${config.name} 技术指标...`);
      
      try {
        const marketService = this.multiMarketService.getService(marketCode);
        
        for (const symbol of config.symbols) {
          try {
            // 获取历史数据用于计算技术指标
            const historicalData = await marketService.fetchHistoricalData(symbol, '30d', 'd');
            
            if (historicalData && historicalData.klines.length >= 20) {
              // 计算并保存技术指标
              await marketService.calculateAndSaveTechnicals(historicalData);
              logger.info(`✅ ${config.name} ${symbol} 技术指标已修复`);
              this.fixReport.fixedIssues++;
            } else {
              logger.warn(`⚠️ ${config.name} ${symbol} 数据不足，无法计算技术指标`);
              this.fixReport.failedFixes++;
            }
            
            // 避免API限制
            await new Promise(resolve => setTimeout(resolve, 1000));
            
          } catch (error) {
            logger.error(`❌ ${config.name} ${symbol} 技术指标修复失败:`, error.message);
            this.fixReport.failedFixes++;
          }
        }
        
      } catch (error) {
        logger.error(`❌ ${config.name} 技术指标修复失败:`, error.message);
      }
    }
  }

  /**
   * 验证数据完整性
   */
  async validateDataIntegrity() {
    logger.info('✅ 验证数据完整性...');
    
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      logger.info(`📊 验证 ${config.name} 数据完整性...`);
      
      try {
        // 验证快照数据
        const snapshotTable = this.prisma[config.snapshotTable];
        if (snapshotTable) {
          const snapshotCount = await snapshotTable.count();
          logger.info(`  - 快照数据: ${snapshotCount} 条`);
        }
        
        // 验证日度数据
        const dailyTable = this.prisma[config.dailyTable];
        if (dailyTable) {
          const dailyCount = await dailyTable.count();
          logger.info(`  - 日度数据: ${dailyCount} 条`);
        }
        
        // 验证K线数据
        const klineTable = this.prisma[config.klineTable];
        if (klineTable) {
          const klineCount = await klineTable.count();
          logger.info(`  - K线数据: ${klineCount} 条`);
        }
        
        // 验证技术指标
        const technicalTable = this.prisma[config.technicalTable];
        if (technicalTable) {
          const technicalCount = await technicalTable.count();
          logger.info(`  - 技术指标: ${technicalCount} 条`);
        }
        
      } catch (error) {
        logger.error(`❌ 验证 ${config.name} 数据完整性失败:`, error.message);
      }
    }
  }

  /**
   * 生成修复报告
   */
  generateFixReport() {
    this.fixReport.endTime = new Date();
    const duration = this.fixReport.endTime - this.fixReport.startTime;
    
    logger.info('\n📊 数据修复报告:');
    logger.info('='.repeat(50));
    logger.info(`开始时间: ${this.fixReport.startTime.toLocaleString()}`);
    logger.info(`结束时间: ${this.fixReport.endTime.toLocaleString()}`);
    logger.info(`总耗时: ${Math.round(duration / 1000)} 秒`);
    logger.info(`检测到问题: ${this.fixReport.totalIssues} 个`);
    logger.info(`修复成功: ${this.fixReport.fixedIssues} 个`);
    logger.info(`修复失败: ${this.fixReport.failedFixes} 个`);
    logger.info(`修复成功率: ${this.fixReport.totalIssues > 0 ? Math.round((this.fixReport.fixedIssues / this.fixReport.totalIssues) * 100) : 0}%`);
    logger.info('='.repeat(50));
    
    // 保存报告到文件
    const reportPath = `/root/日本金融项目/backend/stock-data-service/logs/data-fix-report-${moment().format('YYYY-MM-DD-HH-mm-ss')}.json`;
    fs.writeFileSync(reportPath, JSON.stringify(this.fixReport, null, 2));
    logger.info(`📄 修复报告已保存: ${reportPath}`);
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
  const autoFixService = new DataAutoFixService();
  
  try {
    await autoFixService.runAutoFix();
    process.exit(0);
  } catch (error) {
    logger.error('❌ 数据修复失败:', error);
    process.exit(1);
  }
}

// 运行修复
main().catch(error => {
  logger.error('❌ 程序异常:', error);
  process.exit(1);
});
