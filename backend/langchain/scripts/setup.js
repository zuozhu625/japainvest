#!/usr/bin/env node

/**
 * 环境设置脚本
 * 用于初始化项目环境、验证配置和创建必要的目录结构
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function colorLog(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function success(message) {
  colorLog('green', `✅ ${message}`);
}

function error(message) {
  colorLog('red', `❌ ${message}`);
}

function warning(message) {
  colorLog('yellow', `⚠️  ${message}`);
}

function info(message) {
  colorLog('blue', `ℹ️  ${message}`);
}

function header(message) {
  colorLog('cyan', `\n🚀 ${message}`);
  colorLog('cyan', '='.repeat(50));
}

// 项目根目录
const PROJECT_ROOT = path.resolve(__dirname, '..');

// 必需的目录结构
const REQUIRED_DIRS = [
  'config',
  'output',
  'logs',
  'temp'
];

// 必需的环境变量
const REQUIRED_ENV_VARS = [
  'DATABASE_URL',
  'DEEPSEEK_API_KEY'
];

// 可选的环境变量及其默认值
const OPTIONAL_ENV_VARS = {
  'DEEPSEEK_MODEL': 'deepseek-chat',
  'DEEPSEEK_BASE_URL': 'https://api.deepseek.com',
  'DEEPSEEK_TEMPERATURE': '0.1',
  'DEEPSEEK_MAX_TOKENS': '4000',
  'CRYPTO_ANALYSIS_PORT': '3001',
  'CORE_SYMBOLS': 'BTC,ETH,BNB,SOL,XRP,ADA,AVAX,TON,DOGE',
  'FOCUS_SECTORS': '10',
  'TOP_N_GAINERS': '10',
  'TOP_N_LOSERS': '10',
  'MIN_MCAP_USD': '50000000',
  'MIN_VOLUME_USD': '2000000',
  'OUTPUT_LANGUAGE': 'ja',
  'DATE_FORMAT': 'YYYY年M月D日（ddd）JST',
  'FUND_FLOW_METHOD_LABEL': 'Flow Proxy（当日出来高 / 7日平均 − 1）',
  'NODE_ENV': 'development',
  'LOG_LEVEL': 'info'
};

/**
 * 检查并创建目录结构
 */
function createDirectories() {
  header('创建目录结构');
  
  REQUIRED_DIRS.forEach(dir => {
    const dirPath = path.join(PROJECT_ROOT, dir);
    
    if (!fs.existsSync(dirPath)) {
      try {
        fs.mkdirSync(dirPath, { recursive: true });
        success(`创建目录: ${dir}`);
      } catch (err) {
        error(`创建目录失败 ${dir}: ${err.message}`);
      }
    } else {
      info(`目录已存在: ${dir}`);
    }
  });
}

/**
 * 检查环境变量配置
 */
function checkEnvironmentVariables() {
  header('检查环境变量配置');
  
  const envPath = path.join(PROJECT_ROOT, '.env');
  const envExamplePath = path.join(PROJECT_ROOT, '.env.example');
  
  // 检查 .env 文件是否存在
  if (!fs.existsSync(envPath)) {
    if (fs.existsSync(envExamplePath)) {
      warning('.env 文件不存在，正在从 .env.example 复制...');
      try {
        fs.copyFileSync(envExamplePath, envPath);
        success('已创建 .env 文件');
      } catch (err) {
        error(`复制 .env.example 失败: ${err.message}`);
        return false;
      }
    } else {
      error('.env 和 .env.example 文件都不存在');
      return false;
    }
  }
  
  // 加载环境变量
  require('dotenv').config({ path: envPath });
  
  // 检查必需的环境变量
  let missingRequired = [];
  REQUIRED_ENV_VARS.forEach(varName => {
    if (!process.env[varName]) {
      missingRequired.push(varName);
    } else {
      success(`环境变量已设置: ${varName}`);
    }
  });
  
  if (missingRequired.length > 0) {
    error(`缺少必需的环境变量: ${missingRequired.join(', ')}`);
    info('请在 .env 文件中设置这些变量');
    return false;
  }
  
  // 检查可选的环境变量
  Object.entries(OPTIONAL_ENV_VARS).forEach(([varName, defaultValue]) => {
    if (!process.env[varName]) {
      warning(`可选环境变量未设置: ${varName}，将使用默认值: ${defaultValue}`);
    } else {
      info(`环境变量已设置: ${varName} = ${process.env[varName]}`);
    }
  });
  
  return true;
}

/**
 * 检查依赖包
 */
function checkDependencies() {
  header('检查项目依赖');
  
  const packageJsonPath = path.join(PROJECT_ROOT, 'package.json');
  
  if (!fs.existsSync(packageJsonPath)) {
    error('package.json 文件不存在');
    return false;
  }
  
  const nodeModulesPath = path.join(PROJECT_ROOT, 'node_modules');
  
  if (!fs.existsSync(nodeModulesPath)) {
    warning('node_modules 目录不存在，正在安装依赖...');
    try {
      execSync('npm install', { 
        cwd: PROJECT_ROOT, 
        stdio: 'inherit' 
      });
      success('依赖安装完成');
    } catch (err) {
      error(`依赖安装失败: ${err.message}`);
      return false;
    }
  } else {
    success('依赖已安装');
  }
  
  return true;
}

/**
 * 验证数据库连接
 */
async function validateDatabaseConnection() {
  header('验证数据库连接');
  
  if (!process.env.DATABASE_URL) {
    error('DATABASE_URL 未设置');
    return false;
  }
  
  try {
    const { Client } = require('pg');
    const client = new Client({
      connectionString: process.env.DATABASE_URL
    });
    
    await client.connect();
    await client.query('SELECT 1');
    await client.end();
    
    success('PostgreSQL 数据库连接成功');
    return true;
  } catch (err) {
    error(`数据库连接失败: ${err.message}`);
    return false;
  }
}

/**
 * 验证 Redis 连接（可选）
 */
async function validateRedisConnection() {
  if (!process.env.REDIS_URL) {
    info('Redis URL 未设置，跳过 Redis 连接验证');
    return true;
  }
  
  try {
    const redis = require('redis');
    const client = redis.createClient({
      url: process.env.REDIS_URL
    });
    
    await client.connect();
    await client.ping();
    await client.disconnect();
    
    success('Redis 连接成功');
    return true;
  } catch (err) {
    warning(`Redis 连接失败: ${err.message}`);
    return true; // Redis 是可选的，不影响主要功能
  }
}

/**
 * 验证 DeepSeek API
 */
async function validateDeepSeekAPI() {
  header('验证 DeepSeek API');
  
  if (!process.env.DEEPSEEK_API_KEY) {
    error('DEEPSEEK_API_KEY 未设置');
    return false;
  }
  
  try {
    const { ChatOpenAI } = require('@langchain/openai');
    
    const model = new ChatOpenAI({
      openAIApiKey: process.env.DEEPSEEK_API_KEY,
      modelName: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      temperature: 0.1,
      maxTokens: 100,
      configuration: {
        baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com'
      }
    });
    
    const response = await model.invoke('Hello');
    
    if (response && response.content) {
      success('DeepSeek API 连接成功');
      return true;
    } else {
      error('DeepSeek API 响应异常');
      return false;
    }
  } catch (err) {
    error(`DeepSeek API 验证失败: ${err.message}`);
    return false;
  }
}

/**
 * 创建示例配置文件
 */
function createSampleConfigs() {
  header('创建示例配置文件');
  
  const configDir = path.join(PROJECT_ROOT, 'config');
  
  // 创建分析配置文件
  const analysisConfigPath = path.join(configDir, 'analysis.config.js');
  if (!fs.existsSync(analysisConfigPath)) {
    const analysisConfig = `module.exports = {
  // 核心币种配置
  coreSymbols: [
    'BTC', 'ETH', 'BNB', 'SOL', 'XRP', 
    'ADA', 'AVAX', 'TON', 'DOGE'
  ],
  
  // 分析参数
  focusSectors: 10,
  topNGainers: 10,
  topNLosers: 10,
  minMcapUsd: 50000000,
  minVolumeUsd: 2000000,
  
  // 输出配置
  outputLanguage: 'ja',
  dateFormat: 'YYYY年M月D日（ddd）JST',
  fundFlowMethodLabel: 'Flow Proxy（当日出来高 / 7日平均 − 1）',
  
  // 报告配置
  report: {
    titleMaxLength: 100,
    summaryMinLength: 150,
    summaryMaxLength: 220,
    contentMinLength: 600,
    contentMaxLength: 1200,
    authors: [
      '高橋美咲', '佐藤健', '中村遙', '田中陽介', '鈴木彩',
      '山本直樹', '小林優', '斎藤凛', '松本光', '加藤玲奈',
      '伊藤翼', '渡辺海斗', '石井琴音', '森田悠', '清水葵',
      '阿部徹', '橋本紗季', '岡本玲央', '長谷川潤', '近藤陽'
    ]
  }
};`;
    
    try {
      fs.writeFileSync(analysisConfigPath, analysisConfig);
      success('创建分析配置文件: config/analysis.config.js');
    } catch (err) {
      error(`创建分析配置文件失败: ${err.message}`);
    }
  }
  
  // 创建日志配置文件
  const logConfigPath = path.join(configDir, 'logger.config.js');
  if (!fs.existsSync(logConfigPath)) {
    const logConfig = `module.exports = {
  level: process.env.LOG_LEVEL || 'info',
  format: 'combined',
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  
  // 文件日志配置
  files: {
    error: 'logs/error.log',
    combined: 'logs/combined.log',
    analysis: 'logs/analysis.log'
  },
  
  // 控制台输出配置
  console: {
    level: 'debug',
    colorize: true,
    timestamp: true
  }
};`;
    
    try {
      fs.writeFileSync(logConfigPath, logConfig);
      success('创建日志配置文件: config/logger.config.js');
    } catch (err) {
      error(`创建日志配置文件失败: ${err.message}`);
    }
  }
}

/**
 * 生成设置报告
 */
function generateSetupReport() {
  header('设置完成报告');
  
  success('🎉 环境设置完成！');
  
  console.log('\n📋 下一步操作:');
  console.log('1. 检查并完善 .env 文件中的配置');
  console.log('2. 运行健康检查: npm run health');
  console.log('3. 启动开发服务器: npm run dev');
  console.log('4. 执行测试分析: npm run analysis');
  
  console.log('\n🔗 有用的命令:');
  console.log('- npm start          # 启动生产服务器');
  console.log('- npm run dev        # 启动开发服务器');
  console.log('- npm run health     # 系统健康检查');
  console.log('- npm run analysis   # 执行分析');
  console.log('- npm test           # 运行测试');
  console.log('- npm run lint       # 代码检查');
  
  console.log('\n📚 API 端点:');
  console.log(`- http://localhost:${process.env.CRYPTO_ANALYSIS_PORT || 3001}/api/v1/health`);
  console.log(`- http://localhost:${process.env.CRYPTO_ANALYSIS_PORT || 3001}/api/v1/status`);
  console.log(`- http://localhost:${process.env.CRYPTO_ANALYSIS_PORT || 3001}/api/v1/analysis/daily`);
  console.log(`- http://localhost:${process.env.CRYPTO_ANALYSIS_PORT || 3001}/api/v1/docs`);
}

/**
 * 主设置函数
 */
async function main() {
  console.log('🚀 每日数字货币行情分析智能体 - 环境设置');
  console.log('='.repeat(60));
  
  try {
    // 1. 创建目录结构
    createDirectories();
    
    // 2. 检查环境变量
    const envValid = checkEnvironmentVariables();
    if (!envValid) {
      error('环境变量配置不完整，请检查 .env 文件');
      process.exit(1);
    }
    
    // 3. 检查依赖
    const depsValid = checkDependencies();
    if (!depsValid) {
      error('依赖检查失败');
      process.exit(1);
    }
    
    // 4. 验证数据库连接
    const dbValid = await validateDatabaseConnection();
    if (!dbValid) {
      error('数据库连接验证失败');
      process.exit(1);
    }
    
    // 5. 验证 Redis 连接（可选）
    await validateRedisConnection();
    
    // 6. 验证 DeepSeek API
    const apiValid = await validateDeepSeekAPI();
    if (!apiValid) {
      error('DeepSeek API 验证失败');
      process.exit(1);
    }
    
    // 7. 创建示例配置文件
    createSampleConfigs();
    
    // 8. 生成设置报告
    generateSetupReport();
    
  } catch (err) {
    error(`设置过程中发生错误: ${err.message}`);
    console.error(err.stack);
    process.exit(1);
  }
}

// 处理命令行参数
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
使用方法: node scripts/setup.js [选项]

选项:
  --help, -h     显示帮助信息
  --verbose, -v  详细输出
  --force, -f    强制重新设置

示例:
  node scripts/setup.js
  node scripts/setup.js --verbose
  npm run setup
`);
  process.exit(0);
}

// 运行主函数
if (require.main === module) {
  main().catch(err => {
    error(`设置失败: ${err.message}`);
    process.exit(1);
  });
}

module.exports = {
  createDirectories,
  checkEnvironmentVariables,
  checkDependencies,
  validateDatabaseConnection,
  validateRedisConnection,
  validateDeepSeekAPI,
  createSampleConfigs
};