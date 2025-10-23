#!/usr/bin/env node

/**
 * 启动所有智能体分析API服务
 * 统一管理端口 8095-8100 的智能体服务
 */

import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 智能体服务配置
const AGENT_SERVICES = [
  {
    name: '数字货币市场分析',
    script: 'crypto-analysis-api.js',
    port: 8095,
    env: { CRYPTO_ANALYSIS_PORT: '8095' }
  },
  {
    name: '美股市场每日分析',
    script: 'us-stock-analysis-api.js',
    port: 8096,
    env: { US_STOCK_ANALYSIS_PORT: '8096' }
  },
  {
    name: '日股市场每日分析',
    script: 'jp-stock-analysis-api.js',
    port: 8097,
    env: { JP_STOCK_ANALYSIS_PORT: '8097' }
  },
  {
    name: '港股市场每日分析',
    script: 'hk-stock-analysis-api.js',
    port: 8098,
    env: { HK_STOCK_ANALYSIS_PORT: '8098' }
  },
  {
    name: '币圈每日币种分析',
    script: 'crypto-individual-api.js',
    port: 8099,
    env: { CRYPTO_INDIVIDUAL_PORT: '8099' }
  },
  {
    name: '股市每日个股分析',
    script: 'stock-individual-api.js',
    port: 8100,
    env: { STOCK_INDIVIDUAL_PORT: '8100' }
  }
];

// 存储子进程
const processes = new Map();

// 启动单个服务
function startService(service) {
  return new Promise((resolve, reject) => {
    console.log(`🚀 启动 ${service.name} (端口 ${service.port})...`);
    
    const scriptPath = path.join(__dirname, service.script);
    const child = spawn('node', [scriptPath], {
      env: { ...process.env, ...service.env },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // 存储进程引用
    processes.set(service.name, child);

    // 处理输出
    child.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        console.log(`[${service.name}] ${output}`);
      }
    });

    child.stderr.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        console.error(`[${service.name}] ❌ ${output}`);
      }
    });

    // 处理进程退出
    child.on('exit', (code, signal) => {
      console.log(`[${service.name}] 进程退出 (代码: ${code}, 信号: ${signal})`);
      processes.delete(service.name);
      
      if (code !== 0 && code !== null) {
        console.error(`[${service.name}] ❌ 异常退出`);
      }
    });

    child.on('error', (error) => {
      console.error(`[${service.name}] ❌ 启动失败:`, error);
      reject(error);
    });

    // 等待一段时间确保服务启动
    setTimeout(() => {
      if (!child.killed) {
        console.log(`✅ ${service.name} 启动成功 (PID: ${child.pid})`);
        resolve(child);
      } else {
        reject(new Error(`${service.name} 启动失败`));
      }
    }, 2000);
  });
}

// 检查端口是否可用
async function checkPort(port) {
  return new Promise((resolve) => {
    const { exec } = require('child_process');
    exec(`netstat -tlnp | grep :${port}`, (error, stdout) => {
      if (stdout.trim()) {
        console.warn(`⚠️  端口 ${port} 已被占用`);
        resolve(false);
      } else {
        resolve(true);
      }
    });
  });
}

// 启动所有服务
async function startAllServices() {
  console.log('🎯 日本金融项目 - 智能体分析API服务启动器');
  console.log('=' .repeat(60));
  
  // 检查端口可用性
  console.log('🔍 检查端口可用性...');
  for (const service of AGENT_SERVICES) {
    const available = await checkPort(service.port);
    if (!available) {
      console.error(`❌ 端口 ${service.port} 被占用，${service.name} 可能无法启动`);
    }
  }
  
  console.log('🚀 开始启动所有智能体服务...');
  
  // 逐个启动服务
  for (const service of AGENT_SERVICES) {
    try {
      await startService(service);
      // 服务间启动间隔
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`❌ ${service.name} 启动失败:`, error.message);
    }
  }
  
  console.log('=' .repeat(60));
  console.log('✅ 所有智能体服务启动完成');
  console.log('📊 服务状态:');
  
  AGENT_SERVICES.forEach(service => {
    const isRunning = processes.has(service.name);
    const status = isRunning ? '🟢 运行中' : '🔴 未运行';
    console.log(`   ${service.name}: ${status} (端口 ${service.port})`);
  });
  
  console.log('=' .repeat(60));
  console.log('🌐 服务访问地址:');
  AGENT_SERVICES.forEach(service => {
    console.log(`   ${service.name}: http://localhost:${service.port}`);
  });
  
  console.log('=' .repeat(60));
  console.log('💡 使用 Ctrl+C 停止所有服务');
}

// 优雅关闭所有服务
function gracefulShutdown() {
  console.log('\n🛑 收到关闭信号，正在停止所有服务...');
  
  const shutdownPromises = Array.from(processes.entries()).map(([name, process]) => {
    return new Promise((resolve) => {
      console.log(`🛑 停止 ${name}...`);
      
      // 发送 SIGTERM 信号
      process.kill('SIGTERM');
      
      // 等待进程退出
      const timeout = setTimeout(() => {
        console.log(`⚠️  ${name} 未能在10秒内关闭，强制终止`);
        process.kill('SIGKILL');
        resolve();
      }, 10000);
      
      process.on('exit', () => {
        clearTimeout(timeout);
        console.log(`✅ ${name} 已停止`);
        resolve();
      });
    });
  });
  
  Promise.all(shutdownPromises).then(() => {
    console.log('✅ 所有服务已停止');
    process.exit(0);
  });
}

// 注册信号处理
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// 处理未捕获的异常
process.on('uncaughtException', (error) => {
  console.error('🚨 未捕获的异常:', error);
  gracefulShutdown();
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 未处理的Promise拒绝:', reason);
  gracefulShutdown();
});

// 启动所有服务
startAllServices().catch(error => {
  console.error('❌ 启动失败:', error);
  process.exit(1);
});
