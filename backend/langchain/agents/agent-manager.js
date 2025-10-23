#!/usr/bin/env node

/**
 * 智能体管理器
 * 提供智能体的启动、停止、状态监控等功能
 */

import { spawn } from 'child_process';
import { logger } from '../../src/utils/logger.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class AgentManager {
  constructor() {
    this.agents = new Map();
    this.isShuttingDown = false;
    this.restartAttempts = new Map();
    this.maxRestartAttempts = 3;
    this.restartDelay = 5000; // 5秒
  }

  /**
   * 启动单个智能体
   */
  async startAgent(name, scriptName, options = {}) {
    const {
      autoRestart = true,
      restartDelay = this.restartDelay,
      maxAttempts = this.maxRestartAttempts
    } = options;

    return new Promise((resolve, reject) => {
      const scriptPath = path.join(__dirname, scriptName);
      const agentProcess = spawn('node', [scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: __dirname,
        env: { ...process.env, AGENT_NAME: name }
      });

      // 重置重启计数
      this.restartAttempts.set(name, 0);

      agentProcess.stdout.on('data', (data) => {
        const message = data.toString().trim();
        if (message) {
          logger.info(`[${name.toUpperCase()}] ${message}`);
        }
      });

      agentProcess.stderr.on('data', (data) => {
        const message = data.toString().trim();
        if (message) {
          logger.error(`[${name.toUpperCase()}] ${message}`);
        }
      });

      agentProcess.on('close', (code) => {
        if (!this.isShuttingDown) {
          logger.error(`${name}智能体异常退出，退出码: ${code}`);
          
          if (autoRestart) {
            const attempts = this.restartAttempts.get(name) || 0;
            if (attempts < maxAttempts) {
              this.restartAttempts.set(name, attempts + 1);
              logger.info(`尝试重启${name}智能体... (第${attempts + 1}次尝试)`);
              
              setTimeout(() => {
                if (!this.isShuttingDown) {
                  this.startAgent(name, scriptName, options);
                }
              }, restartDelay);
            } else {
              logger.error(`${name}智能体重启次数超过限制，停止重启`);
            }
          }
        }
      });

      agentProcess.on('error', (error) => {
        logger.error(`${name}智能体启动失败:`, error);
        reject(error);
      });

      // 等待进程启动成功
      setTimeout(() => {
        this.agents.set(name, agentProcess);
        logger.info(`✅ ${name}智能体启动成功 (PID: ${agentProcess.pid})`);
        resolve(agentProcess);
      }, 2000);
    });
  }

  /**
   * 停止单个智能体
   */
  async stopAgent(name) {
    const agentProcess = this.agents.get(name);
    if (!agentProcess) {
      logger.warn(`${name}智能体未运行`);
      return;
    }

    return new Promise((resolve) => {
      logger.info(`停止${name}智能体...`);
      agentProcess.kill('SIGTERM');
      
      // 等待进程关闭，最多等待10秒
      const timeout = setTimeout(() => {
        logger.warn(`${name}智能体未能在10秒内关闭，强制终止`);
        agentProcess.kill('SIGKILL');
        this.agents.delete(name);
        resolve();
      }, 10000);
      
      agentProcess.on('close', () => {
        clearTimeout(timeout);
        this.agents.delete(name);
        logger.info(`✅ ${name}智能体已停止`);
        resolve();
      });
    });
  }

  /**
   * 启动所有智能体
   */
  async startAllAgents() {
    try {
      logger.info('🚀 启动所有智能体服务...');
      
      // 启动数字货币智能体
      await this.startAgent('crypto', 'start-crypto-agent.js');
      
      // 等待2秒后启动股票智能体，避免同时启动造成资源竞争
      await new Promise(resolve => setTimeout(resolve, 2000));
      await this.startAgent('stock', 'start-stock-agent.js');
      
      logger.info('✅ 所有智能体服务已启动');
      
      // 设置优雅关闭处理
      this.setupGracefulShutdown();
      
    } catch (error) {
      logger.error('智能体启动失败:', error);
      throw error;
    }
  }

  /**
   * 停止所有智能体
   */
  async stopAllAgents() {
    this.isShuttingDown = true;
    logger.info('🛑 开始停止所有智能体...');
    
    const stopPromises = Array.from(this.agents.keys()).map(name => 
      this.stopAgent(name)
    );
    
    await Promise.all(stopPromises);
    logger.info('✅ 所有智能体已停止');
  }

  /**
   * 重启智能体
   */
  async restartAgent(name) {
    logger.info(`重启${name}智能体...`);
    await this.stopAgent(name);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await this.startAgent(name, `start-${name}-agent.js`);
  }

  /**
   * 获取智能体状态
   */
  getStatus() {
    const status = {};
    for (const [name, process] of this.agents.entries()) {
      status[name] = {
        pid: process.pid,
        running: !process.killed,
        uptime: process.uptime ? Date.now() - process.uptime : 0,
        restartAttempts: this.restartAttempts.get(name) || 0
      };
    }
    return status;
  }

  /**
   * 设置优雅关闭处理
   */
  setupGracefulShutdown() {
    const shutdown = async () => {
      if (this.isShuttingDown) return;
      this.isShuttingDown = true;
      
      logger.info('🛑 开始优雅关闭所有智能体...');
      await this.stopAllAgents();
      process.exit(0);
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
    process.on('SIGUSR2', shutdown); // nodemon重启信号
  }

  /**
   * 启动状态监控
   */
  startMonitoring(interval = 5 * 60 * 1000) {
    setInterval(() => {
      if (!this.isShuttingDown) {
        const status = this.getStatus();
        logger.info('📊 智能体状态监控:', status);
        
        // 检查是否有智能体异常退出
        for (const [name, agentStatus] of Object.entries(status)) {
          if (!agentStatus.running) {
            logger.warn(`${name}智能体已停止运行`);
          }
        }
      }
    }, interval);
  }
}

export default AgentManager;
