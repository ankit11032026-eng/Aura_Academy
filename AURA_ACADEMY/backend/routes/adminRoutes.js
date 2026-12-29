const express = require('express');
const { body } = require('express-validator');
const { authMiddleware } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const c = require('../controllers/adminController');

const router = express.Router();
const admin = [authMiddleware, authorizeRoles('admin')];

const teacherValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
];

// Public: list of classes (id + name only) for dropdowns
router.get('/public/classes', c.getPublicClasses);

// Classes
router.get('/admin/classes', ...admin, c.getClasses);
router.post('/admin/classes', ...admin, c.createClass);
router.delete('/admin/classes/:id', ...admin, c.deleteClass);

// Student approvals
router.get('/admin/students', ...admin, c.getStudents);
router.put('/admin/students/:id/approve', ...admin, c.approveStudent);
router.put('/admin/students/:id/reject', ...admin, c.rejectStudent);

// Teachers
router.get('/admin/teachers', ...admin, c.getTeachers);
router.post('/admin/teachers', ...admin, teacherValidation, c.createTeacher);
router.put('/admin/teachers/:id/active', ...admin, c.setTeacherActive);

module.exports = router;
