/**
 * PM2 完整配置文件 - 日本金融项目所有服务
 * 包含：前端、后端、智能体、数据采集器、定时调度器
 */

module.exports = {
  apps: [
    // ==================== 核心服务 ====================
    {
      name: 'jp-financial-frontend',
      script: './dist/server/entry.mjs',
      cwd: '/root/日本金融项目',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      max_restarts: 10,              // 最多重启10次
      min_uptime: '30s',              // 运行30秒以上才算成功启动
      listen_timeout: 5000,           // 监听超时5秒
      kill_timeout: 5000,             // 杀死超时5秒
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: 8084
      },
      error_file: './logs/frontend-error.log',
      out_file: './logs/frontend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-financial-backend',
      script: './src/app.js',
      cwd: '/root/日本金融项目/backend',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 10,              // 最多重启10次
      min_uptime: '30s',              // 运行30秒以上才算成功启动
      listen_timeout: 5000,           // 监听超时5秒
      kill_timeout: 5000,             // 杀死超时5秒
      env: {
        NODE_ENV: 'production',
        PORT: 8090
      },
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },

    // ==================== 数据采集器 ====================
    {
      name: 'jp-stock-data-collector',
      script: './start-api-server.js',
      cwd: '/root/日本金融项目/backend/stock-data-service',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8094
      },
      error_file: './logs/stock-data-collector-error.log',
      out_file: './logs/stock-data-collector-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-crypto-data-collector',
      script: './src/app-optimized.js',
      cwd: '/root/日本金融项目/backend/crypto-data-service',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/data-collector-error.log',
      out_file: './logs/data-collector-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },

    // ==================== 新闻智能体 ====================
    {
      name: 'jp-crypto-news-agent',
      script: './crypto-news-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8091
      },
      error_file: '/root/日本金融项目/logs/crypto-news-error.log',
      out_file: '/root/日本金融项目/logs/crypto-news-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-stock-news-agent',
      script: './stock-news-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8092
      },
      error_file: '/root/日本金融项目/logs/stock-news-error.log',
      out_file: '/root/日本金融项目/logs/stock-news-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },

    // ==================== 市场分析智能体 ====================
    {
      name: 'jp-crypto-analysis',
      script: './crypto-analysis-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8095
      },
      error_file: '/root/日本金融项目/logs/crypto-analysis-error.log',
      out_file: '/root/日本金融项目/logs/crypto-analysis-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-us-stock-analysis',
      script: './us-stock-analysis-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8096
      },
      error_file: '/root/日本金融项目/logs/us-stock-analysis-error.log',
      out_file: '/root/日本金融项目/logs/us-stock-analysis-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-jp-stock-analysis',
      script: './jp-stock-analysis-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8097
      },
      error_file: '/root/日本金融项目/logs/jp-stock-analysis-error.log',
      out_file: '/root/日本金融项目/logs/jp-stock-analysis-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-hk-stock-analysis',
      script: './hk-stock-analysis-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8098
      },
      error_file: '/root/日本金融项目/logs/hk-stock-analysis-error.log',
      out_file: '/root/日本金融项目/logs/hk-stock-analysis-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },

    // ==================== 个体分析智能体 API ====================
    {
      name: 'jp-crypto-individual-api',
      script: './crypto-individual-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8099
      },
      error_file: '/root/日本金融项目/logs/crypto-individual-error.log',
      out_file: '/root/日本金融项目/logs/crypto-individual-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-stock-individual-api',
      script: './stock-individual-api.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      max_restarts: 5,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production',
        PORT: 8100
      },
      error_file: '/root/日本金融项目/logs/stock-individual-error.log',
      out_file: '/root/日本金融项目/logs/stock-individual-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },

    // ==================== 个体分析定时调度器（每小时执行）====================
    {
      name: 'jp-crypto-individual-scheduler',
      script: './crypto-individual-scheduler.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '200M',
      max_restarts: 3,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production'
      },
      error_file: '/root/日本金融项目/logs/crypto-individual-scheduler-error.log',
      out_file: '/root/日本金融项目/logs/crypto-individual-scheduler-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'jp-stock-individual-scheduler',
      script: './stock-individual-scheduler.js',
      cwd: '/root/日本金融项目/backend/langchain/agents',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '200M',
      max_restarts: 3,
      min_uptime: '20s',
      env: {
        NODE_ENV: 'production'
      },
      error_file: '/root/日本金融项目/logs/stock-individual-scheduler-error.log',
      out_file: '/root/日本金融项目/logs/stock-individual-scheduler-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
};

