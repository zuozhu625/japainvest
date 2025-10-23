#!/usr/bin/env node

/**
 * 数据健康检查脚本
 * 功能:
 * 1. 检查数据库连接状态
 * 2. 检查各市场数据完整性
 * 3. 检查数据新鲜度
 * 4. 检查API服务状态
 * 5. 生成健康报告
 */

import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import logger from './logger.js';
import moment from 'moment-timezone';
import fs from 'fs';

// 加载环境变量
dotenv.config();

class DataHealthCheckService {
  constructor() {
    this.prisma = new PrismaClient();
    this.healthReport = {
      timestamp: new Date(),
      overall: 'unknown',
      database: {},
      markets: {},
      api: {},
      recommendations: []
    };
    
    // 市场配置
    this.marketConfig = {
      US: {
        name: '美股',
        snapshotTable: 'factUsStockSnapshot',
        dailyTable: 'factUsStockDaily',
        klineTable: 'factUsStockKline',
        technicalTable: 'factUsStockTechnical',
        symbols: ['AAPL', 'MSFT', 'GOOGL', 'TSLA', 'AMZN', 'NVDA', 'META']
      },
      JP: {
        name: '日股',
        snapshotTable: 'factJpStockSnapshot',
        dailyTable: 'factJpStockDaily',
        klineTable: 'factJpStockKline',
        technicalTable: 'factJpStockTechnical',
        symbols: ['7203', '6758', '9984', '6861', '8306']
      },
      HK: {
        name: '港股',
        snapshotTable: 'factHkStockSnapshot',
        dailyTable: 'factHkStockDaily',
        klineTable: 'factHkStockKline',
        technicalTable: 'factHkStockTechnical',
        symbols: ['0700', '0005', '1299', '0939', '1398']
      },
      CN: {
        name: 'A股',
        snapshotTable: 'factCnStockSnapshot',
        dailyTable: 'factCnStockDaily',
        klineTable: 'factCnStockKline',
        technicalTable: 'factCnStockTechnical',
        symbols: ['000001', '000002', '002415', '300750', '600036']
      }
    };
  }

  /**
   * 执行健康检查
   */
  async runHealthCheck() {
    try {
      logger.info('🏥 开始数据健康检查...');
      
      // 1. 检查数据库连接
      await this.checkDatabaseHealth();
      
      // 2. 检查各市场数据
      await this.checkMarketsHealth();
      
      // 3. 检查API服务状态
      await this.checkApiHealth();
      
      // 4. 生成健康报告
      this.generateHealthReport();
      
      logger.info('✅ 数据健康检查完成!');
      
    } catch (error) {
      logger.error('❌ 健康检查失败:', error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  /**
   * 检查数据库健康状态
   */
  async checkDatabaseHealth() {
    logger.info('🔍 检查数据库健康状态...');
    
    try {
      // 测试数据库连接
      await this.prisma.$queryRaw`SELECT 1`;
      this.healthReport.database.connection = 'healthy';
      logger.info('✅ 数据库连接正常');
      
      // 检查数据库大小
      const dbSize = await this.prisma.$queryRaw`
        SELECT pg_size_pretty(pg_database_size(current_database())) as size
      `;
      this.healthReport.database.size = dbSize[0].size;
      logger.info(`📊 数据库大小: ${dbSize[0].size}`);
      
      // 检查表数量
      const tableCount = await this.prisma.$queryRaw`
        SELECT COUNT(*) as count FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      `;
      this.healthReport.database.tableCount = tableCount[0].count;
      logger.info(`📊 数据表数量: ${tableCount[0].count}`);
      
    } catch (error) {
      this.healthReport.database.connection = 'unhealthy';
      this.healthReport.database.error = error.message;
      logger.error('❌ 数据库连接失败:', error.message);
    }
  }

  /**
   * 检查各市场数据健康状态
   */
  async checkMarketsHealth() {
    logger.info('🔍 检查各市场数据健康状态...');
    
    for (const [marketCode, config] of Object.entries(this.marketConfig)) {
      logger.info(`📊 检查 ${config.name} 数据健康状态...`);
      
      this.healthReport.markets[marketCode] = {
        name: config.name,
        status: 'unknown',
        snapshot: { count: 0, freshness: 'unknown' },
        daily: { count: 0, freshness: 'unknown' },
        kline: { count: 0, freshness: 'unknown' },
        technical: { count: 0, freshness: 'unknown' },
        issues: []
      };
      
      try {
        // 检查快照数据
        await this.checkTableHealth(marketCode, config, 'snapshot');
        
        // 检查日度数据
        await this.checkTableHealth(marketCode, config, 'daily');
        
        // 检查K线数据
        await this.checkTableHealth(marketCode, config, 'kline');
        
        // 检查技术指标
        await this.checkTableHealth(marketCode, config, 'technical');
        
        // 评估市场整体健康状态
        this.evaluateMarketHealth(marketCode, config);
        
      } catch (error) {
        this.healthReport.markets[marketCode].status = 'unhealthy';
        this.healthReport.markets[marketCode].issues.push(`检查失败: ${error.message}`);
        logger.error(`❌ ${config.name} 健康检查失败:`, error.message);
      }
    }
  }

  /**
   * 检查表健康状态
   */
  async checkTableHealth(marketCode, config, tableType) {
    const tableName = config[`${tableType}Table`];
    const table = this.prisma[tableName];
    
    if (!table) {
      this.healthReport.markets[marketCode][tableType] = { count: 0, freshness: 'table_not_found' };
      this.healthReport.markets[marketCode].issues.push(`${tableType}表不存在: ${tableName}`);
      return;
    }
    
    try {
      // 检查数据数量
      const count = await table.count();
      this.healthReport.markets[marketCode][tableType].count = count;
      
      // 检查数据新鲜度
      const latestRecord = await table.findFirst({
        orderBy: { updatedAt: 'desc' }
      });
      
      if (latestRecord) {
        const now = new Date();
        const diffHours = (now - latestRecord.updatedAt) / (1000 * 60 * 60);
        
        if (diffHours < 1) {
          this.healthReport.markets[marketCode][tableType].freshness = 'very_fresh';
        } else if (diffHours < 6) {
          this.healthReport.markets[marketCode][tableType].freshness = 'fresh';
        } else if (diffHours < 24) {
          this.healthReport.markets[marketCode][tableType].freshness = 'stale';
        } else {
          this.healthReport.markets[marketCode][tableType].freshness = 'very_stale';
        }
      } else {
        this.healthReport.markets[marketCode][tableType].freshness = 'no_data';
        this.healthReport.markets[marketCode].issues.push(`${tableType}表无数据`);
      }
      
    } catch (error) {
      this.healthReport.markets[marketCode][tableType] = { count: 0, freshness: 'error' };
      this.healthReport.markets[marketCode].issues.push(`${tableType}表检查失败: ${error.message}`);
    }
  }

  /**
   * 评估市场健康状态
   */
  evaluateMarketHealth(marketCode, config) {
    const market = this.healthReport.markets[marketCode];
    let healthyCount = 0;
    let totalCount = 0;
    
    // 检查各个表的状态
    ['snapshot', 'daily', 'kline', 'technical'].forEach(tableType => {
      const table = market[tableType];
      totalCount++;
      
      if (table.count > 0 && table.freshness !== 'very_stale' && table.freshness !== 'no_data') {
        healthyCount++;
      }
    });
    
    // 评估整体状态
    const healthRatio = healthyCount / totalCount;
    
    if (healthRatio >= 0.8) {
      market.status = 'healthy';
    } else if (healthRatio >= 0.5) {
      market.status = 'warning';
    } else {
      market.status = 'unhealthy';
    }
    
    logger.info(`✅ ${config.name} 健康状态: ${market.status} (${healthyCount}/${totalCount})`);
  }

  /**
   * 检查API服务状态
   */
  async checkApiHealth() {
    logger.info('🔍 检查API服务状态...');
    
    try {
      // 检查EODHD API状态
      const eodhdApiKey = process.env.EODHD_API_KEY;
      if (eodhdApiKey) {
        this.healthReport.api.eodhd = 'configured';
        logger.info('✅ EODHD API已配置');
      } else {
        this.healthReport.api.eodhd = 'not_configured';
        this.healthReport.recommendations.push('配置EODHD_API_KEY环境变量');
        logger.warn('⚠️ EODHD API未配置');
      }
      
      // 检查数据库URL
      const databaseUrl = process.env.DATABASE_URL;
      if (databaseUrl) {
        this.healthReport.api.database = 'configured';
        logger.info('✅ 数据库URL已配置');
      } else {
        this.healthReport.api.database = 'not_configured';
        this.healthReport.recommendations.push('配置DATABASE_URL环境变量');
        logger.warn('⚠️ 数据库URL未配置');
      }
      
    } catch (error) {
      this.healthReport.api.error = error.message;
      logger.error('❌ API服务检查失败:', error.message);
    }
  }

  /**
   * 生成健康报告
   */
  generateHealthReport() {
    // 评估整体健康状态
    let healthyMarkets = 0;
    let totalMarkets = 0;
    
    for (const [marketCode, market] of Object.entries(this.healthReport.markets)) {
      totalMarkets++;
      if (market.status === 'healthy') {
        healthyMarkets++;
      }
    }
    
    const overallHealthRatio = healthyMarkets / totalMarkets;
    
    if (overallHealthRatio >= 0.8) {
      this.healthReport.overall = 'healthy';
    } else if (overallHealthRatio >= 0.5) {
      this.healthReport.overall = 'warning';
    } else {
      this.healthReport.overall = 'unhealthy';
    }
    
    // 生成建议
    this.generateRecommendations();
    
    // 输出报告
    this.outputHealthReport();
    
    // 保存报告到文件
    this.saveHealthReport();
  }

  /**
   * 生成建议
   */
  generateRecommendations() {
    for (const [marketCode, market] of Object.entries(this.healthReport.markets)) {
      if (market.status === 'unhealthy') {
        this.healthReport.recommendations.push(`修复${market.name}数据问题`);
      }
      
      if (market.issues.length > 0) {
        this.healthReport.recommendations.push(`${market.name}: ${market.issues.join(', ')}`);
      }
    }
    
    if (this.healthReport.database.connection === 'unhealthy') {
      this.healthReport.recommendations.push('检查数据库连接');
    }
  }

  /**
   * 输出健康报告
   */
  outputHealthReport() {
    logger.info('\n🏥 数据健康检查报告:');
    logger.info('='.repeat(60));
    logger.info(`检查时间: ${this.healthReport.timestamp.toLocaleString()}`);
    logger.info(`整体状态: ${this.healthReport.overall.toUpperCase()}`);
    logger.info(`数据库状态: ${this.healthReport.database.connection}`);
    
    if (this.healthReport.database.size) {
      logger.info(`数据库大小: ${this.healthReport.database.size}`);
    }
    
    logger.info('\n📊 各市场状态:');
    for (const [marketCode, market] of Object.entries(this.healthReport.markets)) {
      logger.info(`${market.name}: ${market.status.toUpperCase()}`);
      logger.info(`  快照: ${market.snapshot.count} 条 (${market.snapshot.freshness})`);
      logger.info(`  日度: ${market.daily.count} 条 (${market.daily.freshness})`);
      logger.info(`  K线: ${market.kline.count} 条 (${market.kline.freshness})`);
      logger.info(`  技术: ${market.technical.count} 条 (${market.technical.freshness})`);
      
      if (market.issues.length > 0) {
        logger.info(`  问题: ${market.issues.join(', ')}`);
      }
    }
    
    if (this.healthReport.recommendations.length > 0) {
      logger.info('\n💡 建议:');
      this.healthReport.recommendations.forEach(rec => {
        logger.info(`  - ${rec}`);
      });
    }
    
    logger.info('='.repeat(60));
  }

  /**
   * 保存健康报告
   */
  saveHealthReport() {
    const reportPath = `/root/日本金融项目/backend/stock-data-service/logs/health-check-${moment().format('YYYY-MM-DD-HH-mm-ss')}.json`;
    
    // 处理BigInt序列化问题
    const reportData = JSON.parse(JSON.stringify(this.healthReport, (key, value) =>
      typeof value === 'bigint' ? value.toString() : value
    ));
    
    fs.writeFileSync(reportPath, JSON.stringify(reportData, null, 2));
    logger.info(`📄 健康报告已保存: ${reportPath}`);
  }

  /**
   * 清理资源
   */
  async cleanup() {
    try {
      await this.prisma.$disconnect();
      logger.info('✅ 资源清理完成');
    } catch (error) {
      logger.error('❌ 资源清理失败:', error);
    }
  }
}

// 主函数
async function main() {
  const healthCheckService = new DataHealthCheckService();
  
  try {
    await healthCheckService.runHealthCheck();
    process.exit(0);
  } catch (error) {
    logger.error('❌ 健康检查失败:', error);
    process.exit(1);
  }
}

// 运行健康检查
main().catch(error => {
  logger.error('❌ 程序异常:', error);
  process.exit(1);
});
