const express = require('express');
const { body } = require('express-validator');
const geminiController = require('../controllers/geminiController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

// All routes require authentication and teacher/admin role
router.use(authMiddleware);
router.use(authorizeRoles('teacher', 'admin'));

// Validation middleware
const generateValidation = [
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('class').trim().notEmpty().withMessage('Class is required'),
  body('chapter').optional().trim(),
  body('mcqCount').optional().isInt({ min: 1, max: 100 }).toInt(),
  body('shortAnswerCount').optional().isInt({ min: 1, max: 100 }).toInt(),
  body('difficulty').optional().isIn(['easy', 'medium', 'hard']),
];

const saveExamValidation = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('classId').notEmpty().withMessage('Class ID is required'),
  body('questions').isArray({ min: 1 }).withMessage('At least 1 question is required'),
  body('examType').optional().isIn(['UNIT_TEST', 'HALF_YEARLY', 'ANNUAL', 'PRACTICE', 'MOCK', 'QUIZ']),
];

// ==================== GENERATION ENDPOINTS ====================
/**
 * Generate questions using Gemini
 * POST /api/gemini/generate-questions
 */
router.post('/generate-questions', generateValidation, geminiController.generateQuestions);

/**
 * Generate questions and get preview/analysis
 * POST /api/gemini/generate-and-preview
 */
router.post('/generate-and-preview', generateValidation, geminiController.generateAndPreview);

/**
 * Save generated exam to database
 * POST /api/gemini/save-exam
 */
router.post('/save-exam', saveExamValidation, geminiController.saveGeneratedExam);

/**
 * Regenerate questions for existing exam
 * POST /api/gemini/regenerate/:examId
 */
router.post('/regenerate/:examId', geminiController.regenerateQuestions);

/**
 * Export exam as PDF (prepare data)
 * POST /api/gemini/export-pdf/:examId
 */
router.post('/export-pdf/:examId', geminiController.exportExamAsPDF);

/**
 * Get AI generation statistics
 * GET /api/gemini/stats
 */
router.get('/stats', authorizeRoles('admin'), geminiController.getAIStats);

module.exports = router;
