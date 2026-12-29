const express = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const c = require('../controllers/parentController');

const router = express.Router();
const parent = [authMiddleware, authorizeRoles('parent')];

// Everything here is read-only and limited to the parent's own children
router.get('/parent/children', ...parent, c.listChildren);
router.get('/parent/children/:childId/summary', ...parent, c.getSummary);
router.get('/parent/children/:childId/results', ...parent, c.getResults);
router.get('/parent/children/:childId/exams', ...parent, c.getExams);
router.get('/parent/children/:childId/assignments', ...parent, c.getAssignments);
router.get('/parent/children/:childId/live-classes', ...parent, c.getLiveClasses);
router.get('/parent/children/:childId/report-card', ...parent, c.reportCardPdf);

module.exports = router;
