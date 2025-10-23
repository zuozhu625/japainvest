# PM2管理工具集使用指南

## 🎯 核心工具（推荐使用）

### 1. 主要部署工具
- **`deploy-robust.sh`** - 健壮的完整部署脚本 ⭐⭐⭐⭐⭐
  ```bash
  ./deploy-robust.sh
  ```
  - 完整的部署流程
  - 错误处理和回滚
  - 健康检查验证

- **`quick-fix.sh`** - 快速修复工具 ⭐⭐⭐⭐
  ```bash
  ./quick-fix.sh
  ```
  - 紧急情况快速修复
  - 解决常见端口占用问题

### 2. 监控诊断工具
- **`pm2-monitor.sh`** - 全功能监控工具 ⭐⭐⭐⭐⭐
  ```bash
  ./pm2-monitor.sh status     # 查看状态
  ./pm2-monitor.sh diagnose   # 全面诊断
  ./pm2-monitor.sh health     # 健康检查
  ./pm2-monitor.sh monitor    # 持续监控
  ./pm2-monitor.sh logs       # 实时日志
  ./pm2-monitor.sh restart    # 安全重启
  ./pm2-monitor.sh cleanup    # 清理僵尸进程
  ```

### 3. 配置文件
- **`ecosystem.config.js`** - PM2进程配置 ⭐⭐⭐⭐⭐
  - 优化的进程生命周期管理
  - 完善的日志配置
  - 健康检查机制

## 📚 文档
- **`docs/PM2部署完整指南.md`** - 完整使用指南 ⭐⭐⭐⭐⭐

## 🔧 备用工具（可选）

### 传统启动脚本
- `start-agents.sh` - 智能体启动脚本
- `start-production.sh` - 生产环境启动脚本

> 💡 **建议**: 优先使用核心工具，它们提供了更好的错误处理和监控功能。

## 🚀 快速开始

### 日常部署
```bash
# 推荐方式
./deploy-robust.sh

# 紧急修复
./quick-fix.sh
```

### 监控检查
```bash
# 健康检查
./pm2-monitor.sh health

# 查看状态
./pm2-monitor.sh status

# 实时监控
./pm2-monitor.sh monitor
```

### 问题诊断
```bash
# 全面诊断
./pm2-monitor.sh diagnose

# 查看日志
./pm2-monitor.sh logs

# 清理问题
./pm2-monitor.sh cleanup
```

## ⚠️ 重要提醒

1. **总是使用核心工具**进行部署和监控
2. **部署前先执行健康检查**确认环境状态
3. **遇到问题先运行诊断**再进行修复
4. **定期监控进程状态**预防问题发生

---

**最后更新**: 2025-10-21  
**工具版本**: 2.0  
**维护状态**: ✅ 活跃维护
