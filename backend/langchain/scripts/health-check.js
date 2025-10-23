#!/usr/bin/env node

/**
 * 系统健康检查脚本
 * 验证数据库连接、API 服务和智能体状态
 */

require('dotenv').config();
const DailyCryptoAnalysisAgent = require('../agents/daily-crypto-analysis.agent');
const DatabaseService = require('../services/database.service');

// 颜色输出
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function colorLog(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// 健康检查项目
const healthChecks = [
  {
    name: '环境变量检查',
    check: checkEnvironmentVariables
  },
  {
    name: '数据库连接检查',
    check: checkDatabaseConnection
  },
  {
    name: 'Redis 连接检查',
    check: checkRedisConnection
  },
  {
    name: 'DeepSeek API 检查',
    check: checkDeepSeekAPI
  },
  {
    name: '智能体功能检查',
    check: checkAgentFunctionality
  },
  {
    name: '数据完整性检查',
    check: checkDataIntegrity
  }
];

// 检查环境变量
async function checkEnvironmentVariables() {
  const required = [
    'DATABASE_URL',
    'DEEPSEEK_API_KEY',
    'DEEPSEEK_MODEL',
    'DEEPSEEK_BASE_URL'
  ];
  
  const optional = [
    'REDIS_URL',
    'CRYPTO_ANALYSIS_PORT',
    'CORE_SYMBOLS',
    'FOCUS_SECTORS'
  ];
  
  const missing = required.filter(key => !process.env[key]);
  const present = required.filter(key => process.env[key]);
  const optionalPresent = optional.filter(key => process.env[key]);
  
  return {
    status: missing.length === 0 ? 'healthy' : 'error',
    details: {
      required: {
        present: present.length,
        missing: missing.length,
        missingKeys: missing
      },
      optional: {
        present: optionalPresent.length,
        total: optional.length,
        presentKeys: optionalPresent
      }
    },
    message: missing.length === 0 
      ? `所有必需环境变量已配置 (${present.length}/${required.length})`
      : `缺少必需环境变量: ${missing.join(', ')}`
  };
}

// 检查数据库连接
async function checkDatabaseConnection() {
  try {
    const dbService = new DatabaseService();
    
    // 测试连接
    await dbService.initialize();
    
    // 测试查询
    const result = await dbService.prisma.$queryRaw`SELECT 1 as test`;
    
    await dbService.disconnect();
    
    return {
      status: 'healthy',
      details: {
        connection: 'successful',
        query: 'successful',
        result: result
      },
      message: 'PostgreSQL 数据库连接正常'
    };
    
  } catch (error) {
    return {
      status: 'error',
      details: {
        connection: 'failed',
        error: error.message
      },
      message: `数据库连接失败: ${error.message}`
    };
  }
}

// 检查 Redis 连接
async function checkRedisConnection() {
  try {
    if (!process.env.REDIS_URL) {
      return {
        status: 'warning',
        details: {
          configured: false
        },
        message: 'Redis 未配置（可选）'
      };
    }
    
    const redis = require('redis');
    const client = redis.createClient({
      url: process.env.REDIS_URL,
      password: process.env.REDIS_PASSWORD
    });
    
    await client.connect();
    
    // 测试操作
    await client.set('health_check', 'test');
    const result = await client.get('health_check');
    await client.del('health_check');
    
    await client.disconnect();
    
    return {
      status: 'healthy',
      details: {
        connection: 'successful',
        operation: 'successful',
        testResult: result
      },
      message: 'Redis 连接正常'
    };
    
  } catch (error) {
    return {
      status: 'error',
      details: {
        connection: 'failed',
        error: error.message
      },
      message: `Redis 连接失败: ${error.message}`
    };
  }
}

// 检查 DeepSeek API
async function checkDeepSeekAPI() {
  try {
    const { ChatOpenAI } = require('@langchain/openai');
    
    const llm = new ChatOpenAI({
      openAIApiKey: process.env.DEEPSEEK_API_KEY,
      modelName: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      temperature: 0.1,
      maxTokens: 100,
      configuration: {
        baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com'
      }
    });
    
    const startTime = Date.now();
    const response = await llm.invoke("健康检查测试，请回复'OK'");
    const endTime = Date.now();
    
    const responseTime = endTime - startTime;
    
    return {
      status: 'healthy',
      details: {
        connection: 'successful',
        responseTime: `${responseTime}ms`,
        model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
        response: response.content.substring(0, 50)
      },
      message: `DeepSeek API 连接正常 (响应时间: ${responseTime}ms)`
    };
    
  } catch (error) {
    return {
      status: 'error',
      details: {
        connection: 'failed',
        error: error.message
      },
      message: `DeepSeek API 连接失败: ${error.message}`
    };
  }
}

// 检查智能体功能
async function checkAgentFunctionality() {
  try {
    const agent = new DailyCryptoAnalysisAgent();
    
    // 检查智能体状态
    const status = agent.getAgentStatus();
    
    // 执行健康检查
    const health = await agent.healthCheck();
    
    return {
      status: health.status === 'healthy' ? 'healthy' : 'warning',
      details: {
        agentStatus: status,
        healthCheck: health
      },
      message: `智能体状态: ${health.status}`
    };
    
  } catch (error) {
    return {
      status: 'error',
      details: {
        error: error.message
      },
      message: `智能体功能检查失败: ${error.message}`
    };
  }
}

// 检查数据完整性
async function checkDataIntegrity() {
  try {
    const DatabaseService = require('../services/database.service');
    const dbService = new DatabaseService();
    
    await dbService.initialize();
    
    // 检查昨天的数据
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateStr = yesterday.toISOString().split('T')[0];
    
    const integrity = await dbService.checkDataIntegrity(dateStr);
    
    await dbService.disconnect();
    
    const issues = [];
    if (!integrity.marketData) issues.push('市场数据');
    if (!integrity.coreAssets) issues.push('核心资产数据');
    if (!integrity.sectorData) issues.push('板块数据');
    if (!integrity.technicalIndicators) issues.push('技术指标数据');
    
    return {
      status: issues.length === 0 ? 'healthy' : 'warning',
      details: {
        date: dateStr,
        integrity: integrity,
        issues: issues
      },
      message: issues.length === 0 
        ? `数据完整性良好 (${dateStr})`
        : `数据完整性问题: ${issues.join(', ')}`
    };
    
  } catch (error) {
    return {
      status: 'error',
      details: {
        error: error.message
      },
      message: `数据完整性检查失败: ${error.message}`
    };
  }
}

// 执行所有健康检查
async function runHealthChecks() {
  console.log('🏥 开始系统健康检查...\n');
  
  const results = [];
  let healthyCount = 0;
  let warningCount = 0;
  let errorCount = 0;
  
  for (const healthCheck of healthChecks) {
    process.stdout.write(`🔍 ${healthCheck.name}... `);
    
    try {
      const result = await healthCheck.check();
      results.push({
        name: healthCheck.name,
        ...result
      });
      
      switch (result.status) {
        case 'healthy':
          colorLog('green', '✅ 正常');
          healthyCount++;
          break;
        case 'warning':
          colorLog('yellow', '⚠️  警告');
          warningCount++;
          break;
        case 'error':
          colorLog('red', '❌ 错误');
          errorCount++;
          break;
      }
      
      if (result.message) {
        console.log(`   ${result.message}`);
      }
      
    } catch (error) {
      colorLog('red', '❌ 异常');
      console.log(`   检查执行失败: ${error.message}`);
      
      results.push({
        name: healthCheck.name,
        status: 'error',
        message: `检查执行失败: ${error.message}`,
        details: { error: error.message }
      });
      errorCount++;
    }
    
    console.log('');
  }
  
  // 输出总结
  console.log('='.repeat(60));
  console.log('📊 健康检查总结:');
  console.log(`   总检查项: ${healthChecks.length}`);
  colorLog('green', `   正常: ${healthyCount}`);
  colorLog('yellow', `   警告: ${warningCount}`);
  colorLog('red', `   错误: ${errorCount}`);
  
  // 整体状态
  let overallStatus;
  if (errorCount > 0) {
    overallStatus = 'error';
    colorLog('red', '\n🚨 系统状态: 错误');
  } else if (warningCount > 0) {
    overallStatus = 'warning';
    colorLog('yellow', '\n⚠️  系统状态: 警告');
  } else {
    overallStatus = 'healthy';
    colorLog('green', '\n✅ 系统状态: 健康');
  }
  
  // 详细结果（如果需要）
  if (process.argv.includes('--verbose') || process.argv.includes('-v')) {
    console.log('\n📋 详细结果:');
    console.log(JSON.stringify(results, null, 2));
  }
  
  return {
    overallStatus,
    summary: {
      total: healthChecks.length,
      healthy: healthyCount,
      warning: warningCount,
      error: errorCount
    },
    results
  };
}

// 主函数
async function main() {
  try {
    const startTime = Date.now();
    const healthResult = await runHealthChecks();
    const endTime = Date.now();
    
    console.log(`\n⏱️  检查耗时: ${((endTime - startTime) / 1000).toFixed(2)} 秒`);
    
    // 根据结果设置退出码
    if (healthResult.overallStatus === 'error') {
      process.exit(1);
    } else if (healthResult.overallStatus === 'warning') {
      process.exit(2);
    } else {
      process.exit(0);
    }
    
  } catch (error) {
    console.error('❌ 健康检查执行失败:', error);
    process.exit(1);
  }
}

// 显示帮助信息
function showHelp() {
  console.log(`
系统健康检查脚本

用法:
  node scripts/health-check.js [选项]

选项:
  -v, --verbose    显示详细结果
  -h, --help       显示帮助信息

退出码:
  0 - 所有检查通过
  1 - 存在错误
  2 - 存在警告

检查项目:
  - 环境变量配置
  - PostgreSQL 数据库连接
  - Redis 连接（可选）
  - DeepSeek API 连接
  - 智能体功能
  - 数据完整性

示例:
  # 基本健康检查
  node scripts/health-check.js

  # 详细输出
  node scripts/health-check.js --verbose
`);
}

// 处理命令行参数
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  showHelp();
  process.exit(0);
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = { runHealthChecks, healthChecks };