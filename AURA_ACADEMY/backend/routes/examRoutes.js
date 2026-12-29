const express = require('express');
const { body } = require('express-validator');
const examController = require('../controllers/examController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { authorizeRoles, authorizeClassAccess } = require('../middleware/roleMiddleware');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Validation middleware
const createExamValidation = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('classId').notEmpty().withMessage('Class ID is required'),
  body('examType').isIn(['UNIT_TEST', 'HALF_YEARLY', 'ANNUAL', 'PRACTICE', 'MOCK', 'QUIZ']),
  body('duration').isInt({ min: 5, max: 480 }).withMessage('Duration must be between 5-480 minutes'),
];

const submitExamValidation = [
  body('answers').isArray({ min: 1 }).withMessage('Answers must be a non-empty array'),
];

// ==================== CREATE & LIST ====================
router.post('/', authorizeRoles('teacher', 'admin'), createExamValidation, examController.createExam);
router.get('/', examController.getAllExams);

// ==================== SINGLE EXAM ====================
router.get('/:id', examController.getExamDetails);
router.put('/:id', authorizeRoles('teacher', 'admin'), examController.updateExam);
router.delete('/:id', authorizeRoles('teacher', 'admin'), examController.deleteExam);

// ==================== EXAM OPERATIONS ====================
router.post('/:id/publish', authorizeRoles('teacher', 'admin'), examController.publishExam);
router.post('/:id/submit', authorizeRoles('student'), submitExamValidation, examController.submitExam);
router.get('/:id/results', examController.getExamResults);
router.get('/:id/statistics', authorizeRoles('teacher', 'admin'), examController.getExamStatistics);

module.exports = router;
