const express = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { makeUpload, single } = require('../middleware/upload');
const c = require('../controllers/classroomController');

const router = express.Router();

const teacher = [authMiddleware, authorizeRoles('teacher', 'admin')];
const student = [authMiddleware, authorizeRoles('student')];
const anyone = [authMiddleware, authorizeRoles('teacher', 'admin', 'student')];

const notesUpload = makeUpload('notes');
const assignmentUpload = makeUpload('assignments');
const submissionUpload = makeUpload('submissions');

// Notes
router.get('/notes', ...anyone, c.getNotes);
router.post('/notes', ...teacher, single(notesUpload, 'file'), c.createNote);
router.delete('/notes/:id', ...teacher, c.deleteNote);

// Assignments
router.get('/assignments', ...anyone, c.getAssignments);
router.post('/assignments', ...teacher, single(assignmentUpload, 'file'), c.createAssignment);
router.delete('/assignments/:id', ...teacher, c.deleteAssignment);
router.get('/assignments/:id/submissions', ...teacher, c.getSubmissions);
router.post('/assignments/:id/submit', ...student, single(submissionUpload, 'file'), c.submitAssignment);
router.put('/assignments/submissions/:submissionId/grade', ...teacher, c.gradeSubmission);

// Live classes
router.get('/live-classes', ...anyone, c.getLiveClasses);
router.post('/live-classes', ...teacher, c.createLiveClass);
router.post('/live-classes/:id/start', ...teacher, c.startLiveClass);
router.post('/live-classes/:id/end', ...teacher, c.endLiveClass);
router.delete('/live-classes/:id', ...teacher, c.deleteLiveClass);

module.exports = router;
