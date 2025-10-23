import express from 'express';
import {
  getStockIndividualAnalysisList,
  getStockIndividualAnalysisById
} from '../controllers/stockIndividualController.js';

const router = express.Router();

/**
 * @route   GET /api/v1/stock-individual
 * @desc    获取个股分析列表
 * @access  Public
 * @params  {number} page - 页码 (默认: 1)
 * @params  {number} limit - 每页数量 (默认: 10, 最大: 50)
 * @params  {string} symbol - 股票代码过滤
 * @params  {string} market - 市场过滤 (US, JP, HK)
 * @params  {string} sortBy - 排序字段 (默认: createdAt)
 * @params  {string} sortOrder - 排序方向 (asc, desc, 默认: desc)
 */
router.get('/', getStockIndividualAnalysisList);

/**
 * @route   GET /api/v1/stock-individual/:id
 * @desc    获取单个个股分析详情
 * @access  Public
 */
router.get('/:id', getStockIndividualAnalysisById);

export default router;
