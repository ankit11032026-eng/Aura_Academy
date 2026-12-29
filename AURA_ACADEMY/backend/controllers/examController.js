const Exam = require('../models/Exam');
const ExamSubmission = require('../models/ExamSubmission');
const Class = require('../models/Class');
const StudentProfile = require('../models/StudentProfile');
const { validationResult } = require('express-validator');

/**
 * Create Exam
 * @route POST /api/exams
 * @access Teacher, Admin
 */
exports.createExam = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const {
      title,
      description,
      subject,
      chapter,
      classId,
      examType,
      duration,
      totalMarks,
      scheduledStartTime,
      scheduledEndTime,
      questions = [],
      instructions = [],
      tags = [],
    } = req.body;

    // Verify class exists
    const classDoc = await Class.findById(classId);
    if (!classDoc) {
      return res.status(404).json({
        success: false,
        message: 'Class not found',
        code: 'CLASS_NOT_FOUND',
      });
    }

    // Create exam
    const newExam = new Exam({
      title,
      description,
      subject,
      chapter,
      class: classId,
      examType,
      duration,
      totalMarks: totalMarks || questions.reduce((sum, q) => sum + (q.marks || 0), 0),
      scheduledStartTime: new Date(scheduledStartTime),
      scheduledEndTime: new Date(scheduledEndTime),
      questions: questions.map((q, idx) => ({
        ...q,
        questionNumber: idx + 1,
        createdAt: new Date(),
      })),
      instructions,
      tags,
      createdBy: req.user._id,
      status: 'draft',
    });

    await newExam.save();

    res.status(201).json({
      success: true,
      message: 'Exam created successfully',
      data: newExam.getExamSummary(),
    });
  } catch (error) {
    console.error('Create exam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create exam',
      code: 'CREATE_ERROR',
      error: error.message,
    });
  }
};

/**
 * Get All Exams (with pagination)
 * @route GET /api/exams?page=1&limit=10&class=classId
 * @access Authenticated
 */
exports.getAllExams = async (req, res) => {
  try {
    const { page = 1, limit = 10, classId, subject, status } = req.query;

    const query = {};

    if (classId) query.class = classId;
    if (subject) query.subject = subject;
    if (status) query.status = status;

    // Role-based filtering
    if (req.user.role === 'teacher') {
      query.createdBy = req.user._id;
    } else if (req.user.role === 'student') {
      query.isPublished = true;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const exams = await Exam.find(query)
      .sort({ scheduledStartTime: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('class', 'className')
      .populate('createdBy', 'firstName lastName');

    const total = await Exam.countDocuments(query);

    res.status(200).json({
      success: true,
      data: exams,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Get exams error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch exams',
      code: 'FETCH_ERROR',
      error: error.message,
    });
  }
};

/**
 * Get Exam Details
 * @route GET /api/exams/:id
 * @access Authenticated
 */
exports.getExamDetails = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id)
      .populate('class', 'className')
      .populate('createdBy', 'firstName lastName email');

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    // Check authorization
    if (req.user.role === 'student' && !exam.isPublished) {
      return res.status(403).json({
        success: false,
        message: 'Exam is not published',
        code: 'NOT_PUBLISHED',
      });
    }

    // For students, return without answers (unless exam is completed)
    let examData = exam.toObject();
    if (req.user.role === 'student') {
      examData.questions = examData.questions.map((q) => {
        const { correctAnswer, explanation, expectedAnswer, keyPoints, ...rest } = q;
        return rest;
      });
    }

    res.status(200).json({
      success: true,
      data: examData,
    });
  } catch (error) {
    console.error('Get exam details error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch exam details',
      code: 'FETCH_ERROR',
      error: error.message,
    });
  }
};

/**
 * Update Exam
 * @route PUT /api/exams/:id
 * @access Teacher (Creator), Admin
 */
exports.updateExam = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    // Check authorization
    if (exam.createdBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this exam',
        code: 'UNAUTHORIZED',
      });
    }

    // Cannot update if exam has already started or submissions exist
    if (exam.status === 'ongoing' || exam.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update an ongoing or completed exam',
        code: 'EXAM_LOCKED',
      });
    }

    const updates = req.body;
    const allowedUpdates = [
      'title',
      'description',
      'duration',
      'scheduledStartTime',
      'scheduledEndTime',
      'instructions',
      'tags',
      'antiCheatSettings',
    ];

    Object.keys(updates).forEach((key) => {
      if (allowedUpdates.includes(key)) {
        exam[key] = updates[key];
      }
    });

    await exam.save();

    res.status(200).json({
      success: true,
      message: 'Exam updated successfully',
      data: exam.getExamSummary(),
    });
  } catch (error) {
    console.error('Update exam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update exam',
      code: 'UPDATE_ERROR',
      error: error.message,
    });
  }
};

/**
 * Publish Exam
 * @route POST /api/exams/:id/publish
 * @access Teacher (Creator), Admin
 */
exports.publishExam = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    // Check authorization
    if (exam.createdBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to publish this exam',
        code: 'UNAUTHORIZED',
      });
    }

    await exam.publishExam();

    res.status(200).json({
      success: true,
      message: 'Exam published successfully',
      data: exam.getExamSummary(),
    });
  } catch (error) {
    console.error('Publish exam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to publish exam',
      code: 'PUBLISH_ERROR',
      error: error.message,
    });
  }
};

/**
 * Submit Exam
 * @route POST /api/exams/:id/submit
 * @access Student
 */
exports.submitExam = async (req, res) => {
  try {
    const { answers } = req.body;

    const exam = await Exam.findById(req.params.id);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    // Check if exam is active
    const now = new Date();
    if (now < exam.scheduledStartTime || now > exam.scheduledEndTime) {
      return res.status(400).json({
        success: false,
        message: 'Exam is not currently active',
        code: 'EXAM_NOT_ACTIVE',
      });
    }

    // Get student profile
    const studentProfile = await StudentProfile.findOne({ userId: req.user._id });

    // Create submission
    const submission = new ExamSubmission({
      examId: exam._id,
      studentId: req.user._id,
      studentName: req.user.firstName + ' ' + req.user.lastName,
      rollNumber: studentProfile?.rollNumber,
      class: exam.class,
      answers: answers.map((ans, idx) => ({
        questionNumber: idx + 1,
        questionId: exam.questions[idx]._id,
        question: exam.questions[idx].question,
        questionType: exam.questions[idx].questionType,
        marks: exam.questions[idx].marks,
        selectedOption: ans.selectedOption,
        studentAnswer: ans.studentAnswer,
        isSkipped: ans.isSkipped,
        isFlagged: ans.isFlagged,
        answeredAt: new Date(),
        isCorrect:
          ans.selectedOption === exam.questions[idx].correctAnswer ? true : false,
        correctOption: exam.questions[idx].correctAnswer,
      })),
      totalMarks: exam.totalMarks,
      status: 'submitted',
      submittedAt: new Date(),
    });

    await submission.save();

    // Update exam statistics
    exam.totalAttempts += 1;
    const avgScore = (exam.averageScore * (exam.totalAttempts - 1) + submission.marksObtained) / exam.totalAttempts;
    exam.averageScore = avgScore;

    if (submission.marksObtained > exam.highestScore) {
      exam.highestScore = submission.marksObtained;
    }
    if (submission.marksObtained < exam.lowestScore || exam.lowestScore === 0) {
      exam.lowestScore = submission.marksObtained;
    }

    await exam.save();

    res.status(200).json({
      success: true,
      message: 'Exam submitted successfully',
      data: {
        submissionId: submission._id,
        marksObtained: submission.marksObtained,
        percentage: submission.percentage,
        result: submission.result,
        grade: submission.grade,
      },
    });
  } catch (error) {
    console.error('Submit exam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit exam',
      code: 'SUBMIT_ERROR',
      error: error.message,
    });
  }
};

/**
 * Get Exam Results (for Student)
 * @route GET /api/exams/:id/results
 * @access Student, Teacher, Admin
 */
exports.getExamResults = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    let query = { examId: exam._id };

    // Students can only see their own results
    if (req.user.role === 'student') {
      query.studentId = req.user._id;
    }

    const submissions = await ExamSubmission.find(query)
      .populate('studentId', 'firstName lastName email')
      .sort({ submittedAt: -1 });

    if (submissions.length === 0 && req.user.role === 'student') {
      return res.status(404).json({
        success: false,
        message: 'No submission found',
        code: 'NO_SUBMISSION',
      });
    }

    res.status(200).json({
      success: true,
      data: submissions.map((s) => s.getPerformanceSummary()),
    });
  } catch (error) {
    console.error('Get results error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch results',
      code: 'FETCH_ERROR',
      error: error.message,
    });
  }
};

/**
 * Delete Exam
 * @route DELETE /api/exams/:id
 * @access Teacher (Creator), Admin
 */
exports.deleteExam = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    // Check authorization
    if (exam.createdBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this exam',
        code: 'UNAUTHORIZED',
      });
    }

    // Check if submissions exist
    const submissionCount = await ExamSubmission.countDocuments({ examId: exam._id });
    if (submissionCount > 0 && req.user.role !== 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete exam with existing submissions',
        code: 'HAS_SUBMISSIONS',
      });
    }

    await Exam.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Exam deleted successfully',
    });
  } catch (error) {
    console.error('Delete exam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete exam',
      code: 'DELETE_ERROR',
      error: error.message,
    });
  }
};

/**
 * Get Exam Statistics
 * @route GET /api/exams/:id/statistics
 * @access Teacher (Creator), Admin
 */
exports.getExamStatistics = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    const stats = await ExamSubmission.getExamStatistics(exam._id);

    res.status(200).json({
      success: true,
      data: {
        ...stats,
        examTitle: exam.title,
        totalQuestions: exam.questions.length,
        totalMarks: exam.totalMarks,
      },
    });
  } catch (error) {
    console.error('Get statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch statistics',
      code: 'STATS_ERROR',
      error: error.message,
    });
  }
};

module.exports = exports;
