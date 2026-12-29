const mongoose = require('mongoose');
const Exam = require('../models/Exam');
const ExamSubmission = require('../models/ExamSubmission');
const StudentProfile = require('../models/StudentProfile');
const User = require('../models/User');
const { examStats } = require('../utils/grading');
const { fail, loadSubmissionContext, buildAnswerViews } = require('../utils/examResults');
const pdf = require('../utils/pdfReports');

const serverError = (res, label, error) => {
  console.error(`${label}:`, error);
  const detail = process.env.NODE_ENV === 'development' ? ` (${error.message})` : '';
  return fail(res, 500, `${label} failed${detail}`, 'SERVER_ERROR');
};

const fileSafe = (s) => String(s || 'report').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'report';

// Builds the whole PDF first, so a mistake still gives a normal JSON error
const sendPdf = (res, filename, footer, build) => {
  const doc = pdf.newDoc(filename);
  build(doc);
  pdf.addFooters(doc, footer);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);
  doc.end();
};

const classNameOf = async (classId) => {
  if (!classId) return '';
  const Class = require('../models/Class');
  const c = await Class.findById(classId).select('className academicYear');
  return c ? `${c.className} (${c.academicYear})` : '';
};

// ==================== ONE RESULT ====================
exports.submissionPdf = async (req, res) => {
  try {
    const ctx = await loadSubmissionContext(req, res, req.params.id);
    if (!ctx) return;
    const { sub, exam } = ctx;
    const { answers, showAnswers } = buildAnswerViews(sub, exam, req.user.role);
    const className = await classNameOf(sub.class || exam.class);

    sendPdf(res, `result_${fileSafe(sub.studentName)}_${fileSafe(exam.title)}.pdf`, `Result - ${exam.title}`, (doc) =>
      pdf.buildSubmissionPdf(doc, {
        student: { name: sub.studentName, rollNumber: sub.rollNumber },
        className,
        exam,
        sub,
        answers,
        showAnswers,
      })
    );
  } catch (error) {
    serverError(res, 'Create PDF', error);
  }
};

// ==================== WHOLE CLASS, ONE EXAM ====================
exports.examPdf = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Exam not found', 'NOT_FOUND');
    const exam = await Exam.findById(req.params.id).populate('createdBy', 'firstName lastName');
    if (!exam) return fail(res, 404, 'Exam not found', 'NOT_FOUND');
    if (req.user.role === 'teacher' && String(exam.createdBy?._id) !== String(req.user._id)) {
      return fail(res, 403, 'This exam belongs to another teacher', 'UNAUTHORIZED');
    }

    const rows = await ExamSubmission.find({ examId: exam._id, status: { $in: ['submitted', 'graded'] } })
      .sort({ marksObtained: -1, submittedAt: 1 })
      .lean();
    const classStudents = await StudentProfile.countDocuments({ class: exam.class });
    const className = await classNameOf(exam.class);
    const teacherName = exam.createdBy ? `${exam.createdBy.firstName} ${exam.createdBy.lastName}` : '';

    sendPdf(res, `class_report_${fileSafe(exam.title)}.pdf`, `Class report - ${exam.title}`, (doc) =>
      pdf.buildExamPdf(doc, { exam, className, teacherName, stats: examStats(rows, classStudents), rows })
    );
  } catch (error) {
    serverError(res, 'Create PDF', error);
  }
};

// ==================== ONE STUDENT, ALL EXAMS ====================
exports.studentPdf = async (req, res) => {
  try {
    const { role, _id } = req.user;
    const studentId = req.params.studentId === 'me' ? String(_id) : req.params.studentId;

    if (role === 'student' && studentId !== String(_id)) {
      return fail(res, 403, 'You can only download your own report', 'UNAUTHORIZED');
    }
    if (!mongoose.isValidObjectId(studentId)) return fail(res, 404, 'Student not found', 'NOT_FOUND');

    const student = await User.findOne({ _id: studentId, role: 'student' }).select('firstName lastName email rollNumber');
    if (!student) return fail(res, 404, 'Student not found', 'NOT_FOUND');

    const subs = await ExamSubmission.find({ studentId, status: { $in: ['submitted', 'graded'] } })
      .sort({ submittedAt: -1 })
      .populate('examId', 'title subject createdBy')
      .lean();

    // A teacher only sees results of their own exams
    const visible = role === 'teacher' ? subs.filter((s) => String(s.examId?.createdBy) === String(_id)) : subs;

    const rows = visible.map((s) => ({
      examTitle: s.examId?.title || 'Exam',
      subject: s.examId?.subject || '',
      submittedAt: s.submittedAt,
      status: s.status,
      marksObtained: s.marksObtained,
      totalMarks: s.totalMarks,
      percentage: s.percentage,
      grade: s.grade,
      result: s.result,
    }));

    const profile = await StudentProfile.findOne({ userId: studentId }).select('class rollNumber');
    const className = await classNameOf(profile?.class);
    const name = `${student.firstName} ${student.lastName}`.trim();

    sendPdf(res, `report_card_${fileSafe(name)}.pdf`, `Report card - ${name}`, (doc) =>
      pdf.buildStudentPdf(doc, {
        student: { name, rollNumber: profile?.rollNumber || student.rollNumber, email: student.email },
        className,
        rows,
      })
    );
  } catch (error) {
    serverError(res, 'Create PDF', error);
  }
};
