/**
 * 市场分析定时调度器
 * 每天日本时间早上7点生成前一天的市场分析报告
 * 包括：数字货币、A股、港股、美股、日股
 */

import cron from 'node-cron';
import moment from 'moment-timezone';
import fs from 'fs/promises';
import path from 'path';

// 导入各个市场的智能体（使用动态导入）
// 这些文件使用CommonJS导出，需要动态导入

// 导入服务
import CNStockService from '../services/cn-stock.service.js';
import HKStockService from '../services/hk-stock.service.js';

class MarketAnalysisScheduler {
    constructor() {
        this.timezone = 'Asia/Tokyo';
        this.outputDir = path.join(process.cwd(), 'output', 'daily-reports');
        this.isRunning = false;
        
        // 初始化服务
        this.cnStockService = new CNStockService();
        this.hkStockService = new HKStockService();
        
        // 智能体将在需要时动态加载
        this.cryptoAgent = null;
        this.jpStockAgent = null;
        this.usStockAgent = null;
        
        this.initializeOutputDirectory();
    }

    /**
     * 初始化输出目录
     */
    async initializeOutputDirectory() {
        try {
            await fs.mkdir(this.outputDir, { recursive: true });
            console.log(`📁 输出目录已创建: ${this.outputDir}`);
        } catch (error) {
            console.error('❌ 创建输出目录失败:', error);
        }
    }

    /**
     * 启动定时任务
     */
    start() {
        if (this.isRunning) {
            console.log('⚠️ 调度器已在运行中');
            return;
        }

        // 每天早上7点（日本时间）执行
        this.cronJob = cron.schedule('0 7 * * *', async () => {
            await this.runDailyAnalysis();
        }, {
            scheduled: true,
            timezone: this.timezone
        });

        this.isRunning = true;
        console.log(`🚀 市场分析调度器已启动 - 每天${this.timezone}早上7:00执行`);
        console.log(`📊 将生成以下市场的分析报告:`);
        console.log(`   • 数字货币市场`);
        console.log(`   • A股市场`);
        console.log(`   • 港股市场`);
        console.log(`   • 美股市场`);
        console.log(`   • 日股市场`);
    }

    /**
     * 停止定时任务
     */
    stop() {
        if (this.cronJob) {
            this.cronJob.destroy();
            this.isRunning = false;
            console.log('🛑 市场分析调度器已停止');
        }
    }

    /**
     * 手动执行每日分析
     */
    async runDailyAnalysis() {
        const startTime = moment().tz(this.timezone);
        const targetDate = startTime.clone().subtract(1, 'day').format('YYYY-MM-DD');
        
        console.log(`\n🔄 开始生成 ${targetDate} 的市场分析报告...`);
        console.log(`⏰ 执行时间: ${startTime.format('YYYY-MM-DD HH:mm:ss')} (${this.timezone})`);

        const results = {
            success: [],
            failed: []
        };

        // 1. 数字货币市场分析
        try {
            console.log('\n📈 正在分析数字货币市场...');
            const cryptoReport = await this.generateCryptoAnalysis(targetDate);
            await this.saveReport('crypto', targetDate, cryptoReport);
            results.success.push('数字货币');
            console.log('✅ 数字货币市场分析完成');
        } catch (error) {
            console.error('❌ 数字货币市场分析失败:', error.message);
            results.failed.push({ market: '数字货币', error: error.message });
        }

        // 2. A股市场分析
        try {
            console.log('\n🇨🇳 正在分析A股市场...');
            const cnStockReport = await this.generateCNStockAnalysis(targetDate);
            await this.saveReport('cn-stock', targetDate, cnStockReport);
            results.success.push('A股');
            console.log('✅ A股市场分析完成');
        } catch (error) {
            console.error('❌ A股市场分析失败:', error.message);
            results.failed.push({ market: 'A股', error: error.message });
        }

        // 3. 港股市场分析
        try {
            console.log('\n🇭🇰 正在分析港股市场...');
            const hkStockReport = await this.generateHKStockAnalysis(targetDate);
            await this.saveReport('hk-stock', targetDate, hkStockReport);
            results.success.push('港股');
            console.log('✅ 港股市场分析完成');
        } catch (error) {
            console.error('❌ 港股市场分析失败:', error.message);
            results.failed.push({ market: '港股', error: error.message });
        }

        // 4. 美股市场分析
        try {
            console.log('\n🇺🇸 正在分析美股市场...');
            const usStockReport = await this.generateUSStockAnalysis(targetDate);
            await this.saveReport('us-stock', targetDate, usStockReport);
            results.success.push('美股');
            console.log('✅ 美股市场分析完成');
        } catch (error) {
            console.error('❌ 美股市场分析失败:', error.message);
            results.failed.push({ market: '美股', error: error.message });
        }

        // 5. 日股市场分析
        try {
            console.log('\n🇯🇵 正在分析日股市场...');
            const jpStockReport = await this.generateJPStockAnalysis(targetDate);
            await this.saveReport('jp-stock', targetDate, jpStockReport);
            results.success.push('日股');
            console.log('✅ 日股市场分析完成');
        } catch (error) {
            console.error('❌ 日股市场分析失败:', error.message);
            results.failed.push({ market: '日股', error: error.message });
        }

        // 生成汇总报告
        await this.generateSummaryReport(targetDate, results);

        const endTime = moment().tz(this.timezone);
        const duration = endTime.diff(startTime, 'minutes');
        
        console.log(`\n📊 ${targetDate} 市场分析报告生成完成!`);
        console.log(`✅ 成功: ${results.success.length}个市场 (${results.success.join(', ')})`);
        if (results.failed.length > 0) {
            console.log(`❌ 失败: ${results.failed.length}个市场`);
            results.failed.forEach(item => {
                console.log(`   • ${item.market}: ${item.error}`);
            });
        }
        console.log(`⏱️ 总耗时: ${duration}分钟`);
    }

    /**
     * 生成数字货币市场分析
     */
    async generateCryptoAnalysis(targetDate) {
        if (!this.cryptoAgent) {
            const { default: CryptoAnalysisAgent } = await import('../agents/daily-crypto-analysis.agent.mjs');
            this.cryptoAgent = new CryptoAnalysisAgent();
        }
        return await this.cryptoAgent.generateDailyAnalysis(targetDate);
    }

    /**
     * 生成A股市场分析
     */
    async generateCNStockAnalysis(targetDate) {
        await this.cnStockService.initialize();
        try {
            const analysis = await this.cnStockService.generateDailyAnalysis(targetDate);
            return analysis;
        } finally {
            await this.cnStockService.disconnect();
        }
    }

    /**
     * 生成港股市场分析
     */
    async generateHKStockAnalysis(targetDate) {
        await this.hkStockService.initialize();
        try {
            const analysis = await this.hkStockService.generateDailyAnalysis(targetDate);
            return analysis;
        } finally {
            await this.hkStockService.disconnect();
        }
    }

    /**
     * 生成美股市场分析
     */
    async generateUSStockAnalysis(targetDate) {
        if (!this.usStockAgent) {
            const { USStockDailyAnalysisAgent } = await import('../agents/us-stock-daily-analysis.agent.js');
            this.usStockAgent = new USStockDailyAnalysisAgent();
        }
        return await this.usStockAgent.performDailyAnalysis(targetDate);
    }

    /**
     * 生成日股市场分析
     */
    async generateJPStockAnalysis(targetDate) {
        if (!this.jpStockAgent) {
            const { JPStockDailyAnalysisAgent } = await import('../agents/jp-stock-daily-analysis.agent.js');
            this.jpStockAgent = new JPStockDailyAnalysisAgent();
        }
        return await this.jpStockAgent.performDailyAnalysis(targetDate);
    }

    /**
     * 保存分析报告
     */
    async saveReport(market, date, content) {
        const fileName = `${date}_${market}_analysis.md`;
        const filePath = path.join(this.outputDir, fileName);
        
        const reportContent = `# ${this.getMarketName(market)}市场分析报告
## 分析日期: ${date}
## 生成时间: ${moment().tz(this.timezone).format('YYYY-MM-DD HH:mm:ss')} (${this.timezone})

---

${content}

---
*本报告由AI智能体自动生成*
`;

        await fs.writeFile(filePath, reportContent, 'utf8');
        console.log(`💾 报告已保存: ${fileName}`);
    }

    /**
     * 生成汇总报告
     */
    async generateSummaryReport(date, results) {
        const fileName = `${date}_market_summary.md`;
        const filePath = path.join(this.outputDir, fileName);
        
        const summaryContent = `# 市场分析汇总报告
## 分析日期: ${date}
## 生成时间: ${moment().tz(this.timezone).format('YYYY-MM-DD HH:mm:ss')} (${this.timezone})

---

## 📊 执行结果

### ✅ 成功生成的市场报告 (${results.success.length}个)
${results.success.map(market => `- ${market}市场`).join('\n')}

${results.failed.length > 0 ? `### ❌ 生成失败的市场报告 (${results.failed.length}个)
${results.failed.map(item => `- ${item.market}市场: ${item.error}`).join('\n')}` : ''}

---

## 📁 报告文件列表
${results.success.map(market => {
    const marketKey = this.getMarketKey(market);
    return `- [${market}市场分析](${date}_${marketKey}_analysis.md)`;
}).join('\n')}

---
*本汇总报告由AI智能体自动生成*
`;

        await fs.writeFile(filePath, summaryContent, 'utf8');
        console.log(`📋 汇总报告已保存: ${fileName}`);
    }

    /**
     * 获取市场名称
     */
    getMarketName(marketKey) {
        const names = {
            'crypto': '数字货币',
            'cn-stock': 'A股',
            'hk-stock': '港股',
            'us-stock': '美股',
            'jp-stock': '日股'
        };
        return names[marketKey] || marketKey;
    }

    /**
     * 获取市场键值
     */
    getMarketKey(marketName) {
        const keys = {
            '数字货币': 'crypto',
            'A股': 'cn-stock',
            '港股': 'hk-stock',
            '美股': 'us-stock',
            '日股': 'jp-stock'
        };
        return keys[marketName] || marketName;
    }

    /**
     * 获取下次执行时间
     */
    getNextExecutionTime() {
        const now = moment().tz(this.timezone);
        const nextExecution = now.clone().add(1, 'day').hour(7).minute(0).second(0);
        
        if (now.hour() < 7) {
            nextExecution.subtract(1, 'day');
        }
        
        return nextExecution.format('YYYY-MM-DD HH:mm:ss');
    }

    /**
     * 获取调度器状态
     */
    getStatus() {
        return {
            isRunning: this.isRunning,
            timezone: this.timezone,
            nextExecution: this.isRunning ? this.getNextExecutionTime() : null,
            outputDirectory: this.outputDir
        };
    }
}

export default MarketAnalysisScheduler;