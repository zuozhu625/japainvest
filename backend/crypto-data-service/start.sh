#!/bin/bash

echo "🚀 启动独立数字货币数据服务..."

# 检查环境
echo "📋 检查环境依赖..."
node --version
redis-cli ping

# 检查数据库
echo "🔍 检查数据库..."
cd /root/crypto-data-service

# 如果没有prisma目录，从主项目复制
if [ ! -d "prisma" ]; then
    echo "📋 复制数据库配置..."
    cp -r /root/日本金融项目/backend/prisma ./
fi

# 生成Prisma客户端
npx prisma generate

# 初始化数据
echo "🌱 初始化种子数据..."
if [ -f "src/scripts/init.js" ]; then
    node src/scripts/init.js
fi

# 启动服务
echo "🌐 启动服务..."
NODE_ENV=production node src/app.js

echo "✅ 独立服务启动完成"
echo "🌐 访问地址: http://localhost:8092"
echo "💚 健康检查: http://localhost:8092/api/health"
echo "📊 调度器状态: http://localhost:8092/scheduler/status"

# 检查端口占用
log_info "检查端口 $SERVICE_PORT 占用情况..."
if netstat -tlnp | grep ":$SERVICE_PORT " > /dev/null; then
    log_error "端口 $SERVICE_PORT 已被占用"
    netstat -tlnp | grep ":$SERVICE_PORT "
    
    read -p "是否停止现有服务? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        PID=$(netstat -tlnp | grep ":$SERVICE_PORT " | awk '{print $7}' | cut -d'/' -f1)
        if [ ! -z "$PID" ]; then
            kill -TERM $PID 2>/dev/null || true
            sleep 2
        fi
        log_success "现有服务已停止"
    else
        exit 1
    fi
fi

# 切换到服务目录
cd "$SERVICE_DIR"

# 检查项目文件
log_info "检查项目文件..."
if [ ! -f "package.json" ]; then
    log_error "未找到package.json文件"
    exit 1
fi

if [ ! -f "src/app.js" ]; then
    log_error "未找到主应用文件"
    exit 1
fi

log_success "项目文件检查通过"

# 检查环境变量
log_info "检查环境配置..."
if [ ! -f ".env" ]; then
    log_warn "未找到.env文件，使用默认配置"
else
    log_success "环境配置文件存在"
fi

# 初始化检查
if [ "$1" = "--init" ] || [ "$1" = "-i" ]; then
    log_info "执行初始化检查..."
    node src/scripts/init.js
    if [ $? -ne 0 ]; then
        log_error "初始化检查失败"
        exit 1
    fi
    log_success "初始化检查完成"
fi

# 启动服务
log_info "启动数字货币数据服务..."

# 设置环境变量
export NODE_ENV=${NODE_ENV:-production}
export SERVICE_PORT=$SERVICE_PORT

# 启动服务并记录PID
nohup node src/app.js > "$LOG_DIR/$SERVICE_NAME.log" 2>&1 &
SERVICE_PID=$!

# 保存PID
echo $SERVICE_PID > "$PID_FILE"

# 等待服务启动
log_info "等待服务启动..."
sleep 3

# 检查服务状态
if kill -0 $SERVICE_PID 2>/dev/null; then
    if netstat -tlnp | grep ":$SERVICE_PORT " > /dev/null; then
        log_success "服务启动成功 (PID: $SERVICE_PID)"
        
        # 健康检查
        log_info "执行健康检查..."
        sleep 2
        
        if curl -s "http://localhost:$SERVICE_PORT/api/health" > /dev/null; then
            log_success "健康检查通过"
        else
            log_warn "健康检查失败，服务可能仍在启动中"
        fi
        
        echo ""
        echo "=========================================="
        echo "🎉 数字货币数据服务启动成功"
        echo "=========================================="
        echo "📋 服务信息:"
        echo "  - 进程ID: $SERVICE_PID"
        echo "  - 监听端口: $SERVICE_PORT"
        echo "  - 日志文件: $LOG_DIR/$SERVICE_NAME.log"
        echo "  - PID文件: $PID_FILE"
        echo ""
        echo "🌐 访问地址:"
        echo "  - 服务首页: http://localhost:$SERVICE_PORT/"
        echo "  - 健康检查: http://localhost:$SERVICE_PORT/api/health"
        echo "  - 市场概览: http://localhost:$SERVICE_PORT/api/overview"
        echo "  - 调度器状态: http://localhost:$SERVICE_PORT/scheduler/status"
        echo ""
        echo "📋 管理命令:"
        echo "  - 查看日志: tail -f $LOG_DIR/$SERVICE_NAME.log"
        echo "  - 停止服务: kill $SERVICE_PID"
        echo "  - 测试API: npm run test-api"
        echo ""
        echo "⏰ 数据收集: 每20分钟自动执行"
        echo "=========================================="
        
    else
        log_error "服务启动失败 - 端口未监听"
        kill $SERVICE_PID 2>/dev/null || true
        rm -f "$PID_FILE"
        exit 1
    fi
else
    log_error "服务启动失败 - 进程异常退出"
    rm -f "$PID_FILE"
    
    if [ -f "$LOG_DIR/$SERVICE_NAME.log" ]; then
        log_error "错误日志:"
        tail -10 "$LOG_DIR/$SERVICE_NAME.log"
    fi
    
    exit 1
fi
