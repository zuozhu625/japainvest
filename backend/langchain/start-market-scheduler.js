#!/usr/bin/env node

/**
 * 市场分析调度器启动脚本
 * 启动定时任务，每天日本时间早上7点生成市场分析报告
 */

import MarketAnalysisScheduler from './scheduler/market-analysis-scheduler.js';
import moment from 'moment-timezone';

// 创建调度器实例
const scheduler = new MarketAnalysisScheduler();

// 处理进程退出
process.on('SIGINT', () => {
    console.log('\n🛑 收到退出信号，正在停止调度器...');
    scheduler.stop();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 收到终止信号，正在停止调度器...');
    scheduler.stop();
    process.exit(0);
});

// 处理未捕获的异常
process.on('uncaughtException', (error) => {
    console.error('❌ 未捕获的异常:', error);
    scheduler.stop();
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ 未处理的Promise拒绝:', reason);
    scheduler.stop();
    process.exit(1);
});

// 启动调度器
async function startScheduler() {
    try {
        console.log('🚀 正在启动市场分析调度器...');
        console.log(`⏰ 当前时间: ${moment().tz('Asia/Tokyo').format('YYYY-MM-DD HH:mm:ss')} (Asia/Tokyo)`);
        
        // 启动定时任务
        scheduler.start();
        
        // 显示状态信息
        const status = scheduler.getStatus();
        console.log('\n📊 调度器状态:');
        console.log(`   运行状态: ${status.isRunning ? '✅ 运行中' : '❌ 已停止'}`);
        console.log(`   时区设置: ${status.timezone}`);
        console.log(`   下次执行: ${status.nextExecution}`);
        console.log(`   输出目录: ${status.outputDirectory}`);
        
        // 询问是否立即执行一次
        console.log('\n💡 提示: 输入 "run" 可立即执行一次分析，输入 "status" 查看状态，输入 "quit" 退出');
        
        // 监听用户输入
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', async (input) => {
            const command = input.trim().toLowerCase();
            
            switch (command) {
                case 'run':
                    console.log('\n🔄 手动执行市场分析...');
                    try {
                        await scheduler.runDailyAnalysis();
                    } catch (error) {
                        console.error('❌ 执行失败:', error.message);
                    }
                    break;
                    
                case 'status':
                    const currentStatus = scheduler.getStatus();
                    console.log('\n📊 当前状态:');
                    console.log(`   运行状态: ${currentStatus.isRunning ? '✅ 运行中' : '❌ 已停止'}`);
                    console.log(`   当前时间: ${moment().tz(currentStatus.timezone).format('YYYY-MM-DD HH:mm:ss')} (${currentStatus.timezone})`);
                    console.log(`   下次执行: ${currentStatus.nextExecution}`);
                    break;
                    
                case 'quit':
                case 'exit':
                    console.log('\n👋 正在退出...');
                    scheduler.stop();
                    process.exit(0);
                    break;
                    
                case 'help':
                    console.log('\n📖 可用命令:');
                    console.log('   run    - 立即执行一次市场分析');
                    console.log('   status - 查看调度器状态');
                    console.log('   quit   - 退出程序');
                    console.log('   help   - 显示帮助信息');
                    break;
                    
                default:
                    if (command) {
                        console.log(`❓ 未知命令: ${command}，输入 "help" 查看可用命令`);
                    }
                    break;
            }
        });
        
    } catch (error) {
        console.error('❌ 启动调度器失败:', error);
        process.exit(1);
    }
}

// 启动
startScheduler();