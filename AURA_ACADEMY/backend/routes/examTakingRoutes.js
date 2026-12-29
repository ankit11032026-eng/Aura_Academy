const express = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const t = require('../controllers/examTakingController');
const r = require('../controllers/reportsController');

const router = express.Router();

const student = [authMiddleware, authorizeRoles('student')];
const staff = [authMiddleware, authorizeRoles('teacher', 'admin')];
const anyone = [authMiddleware, authorizeRoles('student', 'teacher', 'admin')];

// Student: see exams, take them, see results
router.get('/student/exams', ...student, t.listMyExams);
router.post('/student/exams/:id/start', ...student, t.startExam);
router.post('/student/exams/:id/submit', ...student, t.submitExam);
router.get('/student/results', ...student, t.listMyResults);

// Results (student sees own; teacher sees own exams; admin sees all)
router.get('/results/exam/:id', ...staff, t.getExamResults);
router.get('/results/submission/:id', ...anyone, t.getSubmission);
router.put('/results/submission/:id/grade', ...staff, t.gradeSubmission);

// PDF downloads
router.get('/reports/submission/:id/pdf', ...anyone, r.submissionPdf);
router.get('/reports/exam/:id/pdf', ...staff, r.examPdf);
router.get('/reports/student/:studentId/pdf', ...anyone, r.studentPdf);

module.exports = router;
