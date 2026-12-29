const { generateQuestionsWithGemini, generateExamAnalysis } = require('../config/gemini');
const Exam = require('../models/Exam');
const Class = require('../models/Class');
const { validationResult } = require('express-validator');

/**
 * Generate Questions using Gemini AI
 * @route POST /api/gemini/generate-questions
 * @access Teacher, Admin
 */
exports.generateQuestions = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const {
      subject,
      class: studentClass,
      chapter,
      mcqCount = 10,
      shortAnswerCount = 5,
      difficulty = 'medium',
      syllabus = '',
      topicKey = '',
      language = 'English',
    } = req.body;

    // Validate inputs
    if (!subject || !studentClass) {
      return res.status(400).json({
        success: false,
        message: 'Subject and Class are required',
        code: 'MISSING_FIELDS',
      });
    }

    if (mcqCount > parseInt(process.env.EXAM_MAX_QUESTIONS || 500)) {
      return res.status(400).json({
        success: false,
        message: `MCQ count cannot exceed ${process.env.EXAM_MAX_QUESTIONS}`,
        code: 'INVALID_COUNT',
      });
    }

    // Call Gemini API
    const result = await generateQuestionsWithGemini({
      subject,
      class: studentClass,
      chapter,
      mcqCount,
      shortAnswerCount,
      difficulty,
      syllabus,
      topicKey,
      language,
    });

    if (!result.success) {
      return res.status(500).json({
        success: false,
        message: result.message,
        code: 'GEMINI_ERROR',
        error: result.error,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Questions generated successfully',
      data: result.data,
    });
  } catch (error) {
    console.error('Question generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Question generation failed',
      code: 'GENERATION_ERROR',
      error: error.message,
    });
  }
};

/**
 * Generate and Preview Questions (with Modal Data)
 * @route POST /api/gemini/generate-and-preview
 * @access Teacher, Admin
 */
exports.generateAndPreview = async (req, res) => {
  try {
    const {
      subject,
      class: studentClass,
      chapter,
      mcqCount = 10,
      shortAnswerCount = 5,
      difficulty = 'medium',
      classId,
    } = req.body;

    // Generate questions
    const result = await generateQuestionsWithGemini({
      subject,
      class: studentClass,
      chapter,
      mcqCount,
      shortAnswerCount,
      difficulty,
    });

    if (!result.success) {
      return res.status(500).json({
        success: false,
        message: result.message,
        code: 'GEMINI_ERROR',
      });
    }

    const questions = result.data;

    // Generate exam analysis
    const analysis = await generateExamAnalysis({
      subject,
      totalQuestions: questions.totalQuestions,
      totalMarks: questions.totalMarks,
      difficulty,
      duration: Math.ceil((questions.totalQuestions * 2) / 60), // Rough estimate
    });

    res.status(200).json({
      success: true,
      message: 'Questions generated and analyzed',
      data: {
        questions,
        analysis: analysis || null,
        previewData: {
          totalQuestions: questions.totalQuestions,
          mcqCount: questions.mcqQuestions?.length || 0,
          shortAnswerCount: questions.shortAnswerQuestions?.length || 0,
          totalMarks: questions.totalMarks,
          estimatedDuration: questions.estimatedDuration,
          difficulty: questions.difficulty,
          readyForSaving: true,
        },
      },
    });
  } catch (error) {
    console.error('Generate and preview error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate and preview questions',
      code: 'PREVIEW_ERROR',
      error: error.message,
    });
  }
};

/**
 * Save Generated Exam
 * @route POST /api/gemini/save-exam
 * @access Teacher, Admin
 */
exports.saveGeneratedExam = async (req, res) => {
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
      examType = 'PRACTICE',
      difficulty,
      questions,
      scheduledStartTime,
      scheduledEndTime,
      totalMarks,
      duration,
      instructions = [],
      tags = [],
      curriculum = 'CBSE',
    } = req.body;

    // Validate required fields
    if (!title || !subject || !classId || !questions || questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Title, Subject, Class, and Questions are required',
        code: 'MISSING_FIELDS',
      });
    }

    // Verify class exists
    const classDoc = await Class.findById(classId);
    if (!classDoc) {
      return res.status(404).json({
        success: false,
        message: 'Class not found',
        code: 'CLASS_NOT_FOUND',
      });
    }

    // Format questions
    const formattedQuestions = questions.map((q, idx) => ({
      questionNumber: idx + 1,
      question: q.question,
      questionType: q.questionType || 'MCQ',
      difficulty: q.difficulty || difficulty,
      marks: q.marks || 1,
      options: q.options || {},
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
      expectedAnswer: q.expectedAnswer,
      keyPoints: q.keyPoints || [],
      source: 'gemini',
      createdAt: new Date(),
    }));

    // Create exam
    const newExam = new Exam({
      title,
      description,
      subject,
      chapter,
      class: classId,
      examType,
      questions: formattedQuestions,
      totalMarks: totalMarks || formattedQuestions.reduce((sum, q) => sum + (q.marks || 0), 0),
      duration: duration || 60,
      scheduledStartTime: scheduledStartTime || new Date(),
      scheduledEndTime: scheduledEndTime || new Date(Date.now() + 60 * 60 * 1000),
      instructions,
      tags,
      curriculum,
      createdBy: req.user._id,
      aiGenerated: true,
      aiGenerationData: {
        source: 'gemini',
        prompt: `Generated ${questions.length} questions for ${subject} ${chapter}`,
        generatedAt: new Date(),
        modelUsed: 'gemini-1.5-flash',
      },
      status: 'draft',
      visibility: 'class',
    });

    await newExam.save();

    res.status(201).json({
      success: true,
      message: 'Exam saved successfully',
      data: {
        exam: newExam.getExamSummary(),
        examId: newExam._id,
        questionCount: newExam.questions.length,
        totalMarks: newExam.totalMarks,
      },
    });
  } catch (error) {
    console.error('Save exam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save exam',
      code: 'SAVE_ERROR',
      error: error.message,
    });
  }
};

/**
 * Regenerate Questions for Exam
 * @route POST /api/gemini/regenerate/:examId
 * @access Teacher, Admin
 */
exports.regenerateQuestions = async (req, res) => {
  try {
    const { examId } = req.params;

    // Get existing exam
    const exam = await Exam.findById(examId);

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
        message: 'Unauthorized to regenerate this exam',
        code: 'UNAUTHORIZED',
      });
    }

    // Generate new questions with similar parameters
    const result = await generateQuestionsWithGemini({
      subject: exam.subject,
      class: exam.class.toString(),
      chapter: exam.chapter,
      mcqCount: exam.mcqCount,
      shortAnswerCount: exam.shortAnswerCount,
      difficulty: 'medium',
    });

    if (!result.success) {
      return res.status(500).json({
        success: false,
        message: result.message,
        code: 'GEMINI_ERROR',
      });
    }

    const newQuestionsData = result.data;

    // Format and update questions
    const formattedQuestions = [
      ...(newQuestionsData.mcqQuestions || []),
      ...(newQuestionsData.shortAnswerQuestions || []),
    ].map((q, idx) => ({
      questionNumber: idx + 1,
      question: q.question,
      questionType: q.type || 'MCQ',
      difficulty: q.difficulty || 'medium',
      marks: q.marks || 1,
      options: q.options || {},
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
      expectedAnswer: q.expectedAnswer,
      keyPoints: q.keyPoints || [],
      source: 'gemini',
      createdAt: new Date(),
    }));

    // Update exam
    exam.questions = formattedQuestions;
    exam.totalMarks = formattedQuestions.reduce((sum, q) => sum + (q.marks || 0), 0);
    exam.aiGenerationData.generatedAt = new Date();

    await exam.save();

    res.status(200).json({
      success: true,
      message: 'Questions regenerated successfully',
      data: {
        exam: exam.getExamSummary(),
        newQuestionCount: formattedQuestions.length,
        totalMarks: exam.totalMarks,
      },
    });
  } catch (error) {
    console.error('Regenerate questions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to regenerate questions',
      code: 'REGEN_ERROR',
      error: error.message,
    });
  }
};

/**
 * Export Generated Exam as PDF
 * @route POST /api/gemini/export-pdf/:examId
 * @access Teacher, Admin
 */
exports.exportExamAsPDF = async (req, res) => {
  try {
    const { examId } = req.params;

    const exam = await Exam.findById(examId);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found',
        code: 'EXAM_NOT_FOUND',
      });
    }

    // This would integrate with a PDF generation library
    // For now, returning exam data that can be passed to PDF generator

    const pdfData = {
      title: exam.title,
      subject: exam.subject,
      class: exam.class,
      totalQuestions: exam.questions.length,
      totalMarks: exam.totalMarks,
      duration: exam.duration,
      instructions: exam.instructions,
      questions: exam.questions.map((q) => ({
        number: q.questionNumber,
        text: q.question,
        type: q.questionType,
        options: q.options,
        marks: q.marks,
      })),
    };

    res.status(200).json({
      success: true,
      message: 'Exam prepared for PDF export',
      data: pdfData,
      pdfUrl: `/api/gemini/download-pdf/${examId}`, // Placeholder
    });
  } catch (error) {
    console.error('Export PDF error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export exam as PDF',
      code: 'EXPORT_ERROR',
      error: error.message,
    });
  }
};

/**
 * Get AI Generation Statistics
 * @route GET /api/gemini/stats
 * @access Admin
 */
exports.getAIStats = async (req, res) => {
  try {
    const totalAIExams = await Exam.countDocuments({ aiGenerated: true });
    const totalAIQuestions = await Exam.aggregate([
      { $match: { aiGenerated: true } },
      { $group: { _id: null, totalQuestions: { $sum: { $size: '$questions' } } } },
    ]);

    const examsByDifficulty = await Exam.aggregate([
      { $match: { aiGenerated: true } },
      { $group: { _id: '$aiGenerationData.difficulty', count: { $sum: 1 } } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalAIExams,
        totalAIQuestions: totalAIQuestions[0]?.totalQuestions || 0,
        examsByDifficulty,
        apiUsage: {
          geminiCallsToday: 0, // Would need to track this
          tokensUsed: 0,
        },
      },
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch AI statistics',
      code: 'STATS_ERROR',
      error: error.message,
    });
  }
};

module.exports = exports;
