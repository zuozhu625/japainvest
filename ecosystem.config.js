module.exports = {
  apps: [{
    name: 'jp-financial-frontend',
    script: './dist/server/entry.mjs',
    cwd: '/root/日本金融项目',
    instances: 1,
    exec_mode: 'fork',
    
    // 进程管理配置
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    min_uptime: '10s',
    max_restarts: 5,
    
    // 环境变量
    env: {
      NODE_ENV: 'production',
      HOST: '0.0.0.0',
      PORT: 8084
    },
    
    // 日志配置
    error_file: './logs/frontend-error.log',
    out_file: './logs/frontend-out.log',
    log_file: './logs/frontend-combined.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    log_type: 'json',
    
    // 进程关闭配置 - 关键优化
    kill_timeout: 10000,        // 增加到10秒，确保进程完全关闭
    wait_ready: true,           // 等待应用准备就绪
    listen_timeout: 15000,      // 增加监听超时时间
    shutdown_with_message: true, // 支持消息关闭
    
    // 健康检查配置
    health_check_grace_period: 3000,
    health_check_fatal_exceptions: true,
    
    // 进程信号处理
    kill_retry_time: 100,
    
    // 实例配置
    instance_var: 'INSTANCE_ID',
    
    // 高级配置
    node_args: ['--max-old-space-size=1024'],
    
    // 自定义启动脚本钩子
    pre_hook: 'echo "Starting jp-financial-frontend..."',
    post_hook: 'echo "jp-financial-frontend started successfully"'
  }],
  
  // 全局PM2配置
  deploy: {
    production: {
      user: 'root',
      host: 'localhost',
      ref: 'origin/main',
      repo: 'git@github.com:your-repo.git',
      path: '/root/日本金融项目',
      'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env production'
    }
  }
}