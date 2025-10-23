/**
 * 数字货币分析智能体 ES 模块包装器
 * 用于在 ES 模块环境中导入 CommonJS 模块
 */

import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

// 导入 CommonJS 模块
const DailyCryptoAnalysisAgent = require(path.join(__dirname, 'daily-crypto-analysis.agent.js'));

// 导出为 ES 模块
export default DailyCryptoAnalysisAgent;
export { DailyCryptoAnalysisAgent };