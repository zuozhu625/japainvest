// PM2 配置文件 - 独立数字货币数据抓取服务
module.exports = {
  apps: [
    // 数字货币数据抓取API服务 (端口8092)
    {
      name: 'crypto-data-service',
      script: 'start-data-service.js',
      cwd: '/root/日本金融项目/backend/crypto-data-service',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        SERVICE_PORT: 8092,
        SERVICE_HOST: '0.0.0.0'
      },
      error_file: '/root/日本金融项目/backend/crypto-data-service/logs/crypto-data-service-error.log',
      out_file: '/root/日本金融项目/backend/crypto-data-service/logs/crypto-data-service-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      // 重启策略
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: '10s',
      // 健康检查
      listen_timeout: 10000,
      kill_timeout: 5000
    },
    
    // 数字货币数据收集代理 (后台任务)
    {
      name: 'crypto-data-agent',
      script: 'start-crypto-data-agent.js',
      cwd: '/root/日本金融项目/backend/crypto-data-service',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production'
      },
      error_file: '/root/日本金融项目/backend/crypto-data-service/logs/crypto-data-agent-error.log',
      out_file: '/root/日本金融项目/backend/crypto-data-service/logs/crypto-data-agent-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      // 重启策略
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: '10s',
      // 健康检查
      listen_timeout: 10000,
      kill_timeout: 5000
    }
  ]
};
