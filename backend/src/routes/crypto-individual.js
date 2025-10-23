/**
 * 数字货币个股分析路由
 */

import express from 'express';
import { 
  getCryptoIndividualAnalysisList, 
  getCryptoIndividualAnalysisById 
} from '../controllers/cryptoIndividualController.js';

const router = express.Router();

// 获取数字货币个股分析列表
router.get('/', getCryptoIndividualAnalysisList);

// 根据ID获取单个数字货币个股分析
router.get('/:id', getCryptoIndividualAnalysisById);

export default router;
