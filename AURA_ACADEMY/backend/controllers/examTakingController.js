const mongoose = require('mongoose');
const Exam = require('../models/Exam');
const ExamSubmission = require('../models/ExamSubmission');
const StudentProfile = require('../models/StudentProfile');
const { buildAnswers, computeScore, examStats } = require('../utils/grading');
const { fail, studentClassId, loadSubmissionContext, buildAnswerViews } = require('../utils/examResults');

const GRACE_MS = 60 * 1000; // allowance for slow networks when submitting

const serverError = (res, label, error) => {
  console.error(`${label}:`, error);
  const detail = process.env.NODE_ENV === 'development' ? ` (${error.message})` : '';
  return fail(res, 500, `${label} failed${detail}`, 'SERVER_ERROR');
};

// The student gets the full duration from the moment they start
const deadlineOf = (exam, sub) => new Date(new Date(sub.startedAt).getTime() + exam.duration * 60000);

// Grades and stores a submission. Only works once (while status is still "started").
const finish = (exam, sub, incoming, submittedAt, late) => {
  const answers = buildAnswers(exam, incoming, submittedAt);
  const { pendingReview, ...score } = computeScore(answers, exam.totalMarks);
  return {
    pendingReview,
    save: ExamSubmission.findOneAndUpdate(
      { _id: sub._id, status: 'started' },
      {
        $set: {
          answers,
          submittedAt,
          timeSpent: Math.max(0, Math.round((submittedAt - new Date(sub.startedAt)) / 1000)),
          isLateSubmission: late,
          totalMarks: exam.totalMarks,
          ...score,
        },
      },
      { new: true }
    ).lean(),
  };
};

// A student who started but never submitted: close it at the deadline with no answers
const closeExpired = async (examId, subId) => {
  const [exam, sub] = await Promise.all([Exam.findById(examId), ExamSubmission.findById(subId)]);
  if (!exam || !sub || sub.status !== 'started') return sub ? sub.toObject() : null;
  const { save } = finish(exam, sub, new Map(), deadlineOf(exam, sub), true);
  return (await save) || (await ExamSubmission.findById(subId).lean());
};

const summary = (s) =>
  s && {
    _id: s._id,
    status: s.status,
    marksObtained: s.marksObtained,
    totalMarks: s.totalMarks,
    percentage: s.percentage,
    grade: s.grade,
    result: s.result,
    submittedAt: s.submittedAt,
  };

// ==================== STUDENT: EXAM LIST ====================
exports.listMyExams = async (req, res) => {
  try {
    const classId = await studentClassId(req.user);
    if (!classId) return res.json({ success: true, data: [] });

    const exams = await Exam.find({ class: classId, isPublished: true })
      .sort({ scheduledStartTime: -1 })
      .limit(50)
      .select('title subject examType duration totalMarks scheduledStartTime scheduledEndTime questions._id')
      .lean();

    const subs = await ExamSubmission.find({
      studentId: req.user._id,
      examId: { $in: exams.map((e) => e._id) },
    }).lean();
    const byExam = new Map(subs.map((s) => [String(s.examId), s]));

    const now = Date.now();
    for (const exam of exams) {
      const sub = byExam.get(String(exam._id));
      if (sub?.status === 'started' && now > new Date(sub.startedAt).getTime() + exam.duration * 60000 + GRACE_MS) {
        const closed = await closeExpired(exam._id, sub._id);
        if (closed) byExam.set(String(exam._id), closed);
      }
    }

    const data = exams.map((e) => {
      const sub = byExam.get(String(e._id));
      let state;
      if (sub && ['submitted', 'graded'].includes(sub.status)) state = 'completed';
      else if (sub?.status === 'started') state = 'in_progress';
      else if (now < new Date(e.scheduledStartTime).getTime()) state = 'upcoming';
      else if (now > new Date(e.scheduledEndTime).getTime()) state = 'missed';
      else state = 'open';

      return {
        _id: e._id,
        title: e.title,
        subject: e.subject,
        examType: e.examType,
        duration: e.duration,
        totalMarks: e.totalMarks,
        questionCount: (e.questions || []).length,
        scheduledStartTime: e.scheduledStartTime,
        scheduledEndTime: e.scheduledEndTime,
        state,
        mySubmission: summary(sub && sub.status !== 'started' ? sub : null),
      };
    });

    res.json({ success: true, data });
  } catch (error) {
    serverError(res, 'Load exams', error);
  }
};

// ==================== STUDENT: START ====================
exports.startExam = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Exam not found', 'NOT_FOUND');
    const exam = await Exam.findById(req.params.id);
    if (!exam || !exam.isPublished) return fail(res, 404, 'Exam not found', 'NOT_FOUND');

    const classId = await studentClassId(req.user);
    if (!classId || String(classId) !== String(exam.class)) {
      return fail(res, 403, 'This exam is not for your class', 'WRONG_CLASS');
    }

    const now = new Date();
    let sub = await ExamSubmission.findOne({ examId: exam._id, studentId: req.user._id });

    if (sub && sub.status !== 'started') {
      return fail(res, 409, 'You have already submitted this exam', 'ALREADY_SUBMITTED');
    }
    if (sub && now.getTime() > deadlineOf(exam, sub).getTime() + GRACE_MS) {
      await closeExpired(exam._id, sub._id);
      return fail(res, 409, 'Your time for this exam is over. It was submitted automatically.', 'TIME_OVER');
    }

    if (!sub) {
      if (now < exam.scheduledStartTime) return fail(res, 400, 'This exam has not started yet', 'NOT_STARTED');
      if (now > exam.scheduledEndTime) return fail(res, 400, 'This exam is closed', 'EXAM_CLOSED');

      const profile = await StudentProfile.findOne({ userId: req.user._id }).select('rollNumber');
      // upsert so two quick clicks cannot create two attempts
      sub = await ExamSubmission.findOneAndUpdate(
        { examId: exam._id, studentId: req.user._id },
        {
          $setOnInsert: {
            examId: exam._id,
            studentId: req.user._id,
            studentName: `${req.user.firstName} ${req.user.lastName}`.trim(),
            rollNumber: profile?.rollNumber || req.user.rollNumber,
            class: exam.class,
            status: 'started',
            startedAt: now,
            totalMarks: exam.totalMarks,
            answers: [],
          },
        },
        { upsert: true, new: true }
      );
    }

    const questions = exam.questions.map((q, i) => {
      const o = q.toObject();
      return {
        questionNumber: i + 1,
        questionType: o.questionType,
        question: o.question,
        marks: o.marks,
        options: o.questionType === 'MCQ' ? o.options : undefined,
      };
    });

    res.json({
      success: true,
      data: {
        submissionId: sub._id,
        title: exam.title,
        subject: exam.subject,
        duration: exam.duration,
        totalMarks: exam.totalMarks,
        startedAt: sub.startedAt,
        deadline: deadlineOf(exam, sub),
        serverNow: new Date(),
        questions,
      },
    });
  } catch (error) {
    serverError(res, 'Start exam', error);
  }
};

// ==================== STUDENT: SUBMIT ====================
exports.submitExam = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Exam not found', 'NOT_FOUND');
    const exam = await Exam.findById(req.params.id);
    if (!exam || !exam.isPublished) return fail(res, 404, 'Exam not found', 'NOT_FOUND');

    const sub = await ExamSubmission.findOne({ examId: exam._id, studentId: req.user._id });
    if (!sub) return fail(res, 400, 'Start the exam before submitting', 'NOT_STARTED');
    if (sub.status !== 'started') return fail(res, 409, 'You have already submitted this exam', 'ALREADY_SUBMITTED');

    const now = new Date();
    const late = now.getTime() > deadlineOf(exam, sub).getTime() + GRACE_MS;
    const incoming = new Map(
      (Array.isArray(req.body.answers) ? req.body.answers : []).map((a) => [String(a.questionNumber), a])
    );

    const { pendingReview, save } = finish(exam, sub, incoming, now, late);
    const updated = await save;
    if (!updated) return fail(res, 409, 'You have already submitted this exam', 'ALREADY_SUBMITTED');

    res.json({
      success: true,
      message: 'Exam submitted',
      data: {
        submissionId: updated._id,
        marksObtained: updated.marksObtained,
        totalMarks: updated.totalMarks,
        percentage: updated.percentage,
        grade: updated.grade,
        result: updated.result,
        status: updated.status,
        pendingReview,
        isLateSubmission: updated.isLateSubmission,
      },
    });
  } catch (error) {
    serverError(res, 'Submit exam', error);
  }
};

// ==================== STUDENT: MY RESULTS ====================
exports.listMyResults = async (req, res) => {
  try {
    const subs = await ExamSubmission.find({
      studentId: req.user._id,
      status: { $in: ['submitted', 'graded'] },
    })
      .sort({ submittedAt: -1 })
      .limit(100)
      .populate('examId', 'title subject examType')
      .lean();

    const data = subs.map((s) => ({
      submissionId: s._id,
      examTitle: s.examId?.title || 'Exam',
      subject: s.examId?.subject || '',
      examType: s.examId?.examType || '',
      submittedAt: s.submittedAt,
      status: s.status,
      marksObtained: s.marksObtained,
      totalMarks: s.totalMarks,
      percentage: s.percentage,
      grade: s.grade,
      result: s.result,
    }));

    res.json({ success: true, data });
  } catch (error) {
    serverError(res, 'Load results', error);
  }
};

// ==================== ONE RESULT (student, teacher, admin) ====================
exports.getSubmission = async (req, res) => {
  try {
    const ctx = await loadSubmissionContext(req, res, req.params.id);
    if (!ctx) return;
    const { sub, exam } = ctx;
    const { answers, showAnswers } = buildAnswerViews(sub, exam, req.user.role);

    res.json({
      success: true,
      data: {
        student: { name: sub.studentName, rollNumber: sub.rollNumber },
        exam: {
          _id: exam._id,
          title: exam.title,
          subject: exam.subject,
          examType: exam.examType,
          totalMarks: exam.totalMarks,
          duration: exam.duration,
        },
        submission: {
          _id: sub._id,
          status: sub.status,
          marksObtained: sub.marksObtained,
          totalMarks: sub.totalMarks,
          percentage: sub.percentage,
          grade: sub.grade,
          result: sub.result,
          submittedAt: sub.submittedAt,
          timeSpent: sub.timeSpent,
          isLateSubmission: sub.isLateSubmission,
          correctAnswers: sub.correctAnswers,
          partiallyCorrect: sub.partiallyCorrect,
          wrongAnswers: sub.wrongAnswers,
          skippedQuestions: sub.skippedQuestions,
        },
        answers,
        showAnswers,
      },
    });
  } catch (error) {
    serverError(res, 'Load result', error);
  }
};

// ==================== TEACHER / ADMIN: GRADE WRITTEN ANSWERS ====================
exports.gradeSubmission = async (req, res) => {
  try {
    const ctx = await loadSubmissionContext(req, res, req.params.id);
    if (!ctx) return;
    const { sub, exam } = ctx;
    if (sub.status === 'started') return fail(res, 400, 'This exam has not been submitted yet', 'NOT_SUBMITTED');

    const grades = new Map(
      (Array.isArray(req.body.grades) ? req.body.grades : []).map((g) => [String(g.questionNumber), g])
    );

    const answers = sub.answers.map((a) => ({ ...a }));
    for (const a of answers) {
      const g = grades.get(String(a.questionNumber));
      if (!g || a.questionType === 'MCQ' || a.isSkipped) continue;
      if (g.marksObtained === '' || g.marksObtained === null || g.marksObtained === undefined) continue;

      const m = Number(g.marksObtained);
      if (Number.isNaN(m) || m < 0 || m > (a.marks || 0)) {
        return fail(res, 400, `Marks for question ${a.questionNumber} must be between 0 and ${a.marks}`, 'INVALID_MARKS');
      }
      a.marksObtained = m;
      a.markerRemarks = String(g.remarks || '').slice(0, 500);
      a.markedBy = req.user._id;
      a.markedAt = new Date();
    }

    const { pendingReview, ...score } = computeScore(answers, exam.totalMarks);
    await ExamSubmission.updateOne(
      { _id: sub._id },
      { $set: { answers, ...score, gradedAt: new Date(), gradedBy: req.user._id } }
    );

    res.json({
      success: true,
      message: pendingReview ? `Saved. ${pendingReview} answer(s) still need marks.` : 'Saved. The result is final.',
      data: { ...score, pendingReview },
    });
  } catch (error) {
    serverError(res, 'Save marks', error);
  }
};

// ==================== TEACHER / ADMIN: RESULTS OF ONE EXAM ====================
exports.getExamResults = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Exam not found', 'NOT_FOUND');
    const exam = await Exam.findById(req.params.id).populate('class', 'className');
    if (!exam) return fail(res, 404, 'Exam not found', 'NOT_FOUND');
    if (req.user.role === 'teacher' && String(exam.createdBy) !== String(req.user._id)) {
      return fail(res, 403, 'This exam belongs to another teacher', 'UNAUTHORIZED');
    }

    const submissions = await ExamSubmission.find({
      examId: exam._id,
      status: { $in: ['submitted', 'graded'] },
    })
      .sort({ marksObtained: -1, submittedAt: 1 })
      .select('studentId studentName rollNumber status marksObtained totalMarks percentage grade result submittedAt timeSpent isLateSubmission')
      .lean();

    const classStudents = await StudentProfile.countDocuments({ class: exam.class?._id || exam.class });

    res.json({
      success: true,
      data: {
        exam: {
          _id: exam._id,
          title: exam.title,
          subject: exam.subject,
          className: exam.class?.className || '',
          totalMarks: exam.totalMarks,
          scheduledStartTime: exam.scheduledStartTime,
        },
        stats: examStats(submissions, classStudents),
        submissions,
      },
    });
  } catch (error) {
    serverError(res, 'Load exam results', error);
  }
};
