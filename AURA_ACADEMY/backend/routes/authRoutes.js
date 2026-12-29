const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

// Validation middleware
const registerValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
];

const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

// ==================== ADMIN ROUTES ====================
router.post('/admin/register', registerValidation, authController.registerAdmin);

// ==================== TEACHER ROUTES ====================
router.post('/teacher/register', authMiddleware, authorizeRoles('admin'), registerValidation, authController.registerTeacher);

// ==================== STUDENT ROUTES ====================
router.post('/student/register', registerValidation, authController.registerStudent);

// ==================== UNIVERSAL ROUTES ====================
router.post('/login', loginValidation, authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authMiddleware, authController.logout);

// ==================== AUTHENTICATED ROUTES ====================
router.get('/me', authMiddleware, authController.getCurrentUser);
router.put('/profile', authMiddleware, authController.updateProfile);
router.post('/change-password', authMiddleware, authController.changePassword);

module.exports = router;
