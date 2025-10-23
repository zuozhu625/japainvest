/**
 * 股票专家分析路由
 */

import express from 'express';
import { 
  getStockExpertAnalysisList,
  getStockExpertAnalysisById 
} from '../controllers/stockExpertController.js';

const router = express.Router();

// 获取股票专家分析列表
router.get('/', getStockExpertAnalysisList);

// 根据ID获取单个股票专家分析
router.get('/:id', getStockExpertAnalysisById);

export default router;
