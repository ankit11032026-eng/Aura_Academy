const mongoose = require('mongoose');
const Exam = require('../models/Exam');
const ExamSubmission = require('../models/ExamSubmission');
const StudentProfile = require('../models/StudentProfile');

const fail = (res, status, message, code = 'ERROR') =>
  res.status(status).json({ success: false, message, code });

const studentClassId = async (user) => {
  const profile = await StudentProfile.findOne({ userId: user._id }).select('class');
  return profile?.class || null;
};

// Loads a submission and its exam and checks the user may see it.
// On failure it sends the error response itself and returns null.
const loadSubmissionContext = async (req, res, submissionId) => {
  if (!mongoose.isValidObjectId(submissionId)) {
    fail(res, 404, 'Result not found', 'NOT_FOUND');
    return null;
  }
  const sub = await ExamSubmission.findById(submissionId).lean();
  if (!sub) {
    fail(res, 404, 'Result not found', 'NOT_FOUND');
    return null;
  }
  const exam = await Exam.findById(sub.examId);
  if (!exam) {
    fail(res, 404, 'Exam not found', 'NOT_FOUND');
    return null;
  }

  const { role, _id } = req.user;
  if (role === 'student') {
    if (String(sub.studentId) !== String(_id)) {
      fail(res, 403, 'You can only see your own results', 'UNAUTHORIZED');
      return null;
    }
    if (sub.status === 'started') {
      fail(res, 400, 'This exam has not been submitted yet', 'NOT_SUBMITTED');
      return null;
    }
  } else if (role === 'teacher') {
    if (String(exam.createdBy) !== String(_id)) {
      fail(res, 403, 'This exam belongs to another teacher', 'UNAUTHORIZED');
      return null;
    }
  } else if (role !== 'admin') {
    fail(res, 403, 'Not allowed', 'UNAUTHORIZED');
    return null;
  }
  return { sub, exam };
};

// Students only see the right answers once the exam window has closed,
// so they cannot pass them on to classmates who are still sitting the exam.
const canSeeAnswers = (role, exam) => role !== 'student' || new Date() > new Date(exam.scheduledEndTime);

const buildAnswerViews = (sub, exam, role) => {
  // Questions have no ids of their own: question number N is exam.questions[N - 1]
  const questions = exam.questions.map((q) => (typeof q.toObject === 'function' ? q.toObject() : q));
  const showAnswers = canSeeAnswers(role, exam);

  const answers = (sub.answers || []).map((a) => {
    const q = questions[a.questionNumber - 1] || {};
    const view = {
      questionNumber: a.questionNumber,
      question: a.question,
      questionType: a.questionType,
      marks: a.marks,
      options: q.options || null,
      selectedOption: a.selectedOption,
      studentAnswer: a.studentAnswer,
      marksObtained: a.marksObtained,
      markerRemarks: a.markerRemarks,
      isSkipped: !!a.isSkipped,
    };
    if (showAnswers) {
      view.isCorrect = a.isCorrect;
      view.correctOption = a.correctOption;
      view.expectedAnswer = q.expectedAnswer;
      view.keyPoints = q.keyPoints;
      view.explanation = q.explanation;
    }
    return view;
  });

  return { answers, showAnswers };
};

module.exports = { fail, studentClassId, loadSubmissionContext, buildAnswerViews, canSeeAnswers };
