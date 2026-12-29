const mongoose = require('mongoose');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const Exam = require('../models/Exam');
const ExamSubmission = require('../models/ExamSubmission');
const LiveClass = require('../models/LiveClass');
const { Assignment, AssignmentSubmission } = require('../models/Assignment');
const pdf = require('../utils/pdfReports');
const { fail } = require('../utils/examResults');

// A parent can only ever see their own children. Every route below goes through loadChild().

const serverError = (res, label, error) => {
  console.error(`${label}:`, error);
  const detail = process.env.NODE_ENV === 'development' ? ` (${error.message})` : '';
  return fail(res, 500, `${label} failed${detail}`, 'SERVER_ERROR');
};

const fileSafe = (s) => String(s || 'report').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'report';
const round2 = (n) => Math.round(n * 100) / 100;
const fullName = (u) => `${u.firstName || ''} ${u.lastName || ''}`.trim();

// ---------- who are this parent's children? ----------
// A child is linked in any of these ways (all optional, they are combined):
//   1. parent.linkedStudent
//   2. StudentProfile.parentIds contains the parent
//   3. StudentProfile.primaryParentEmail / secondaryParentEmail equals the parent's email
const childIdsOf = async (parent) => {
  const ids = new Set();
  if (parent.linkedStudent) ids.add(String(parent.linkedStudent));

  const profiles = await StudentProfile.find({
    $or: [
      { parentIds: parent._id },
      { primaryParentEmail: parent.email },
      { secondaryParentEmail: parent.email },
    ],
  }).select('userId');
  profiles.forEach((p) => ids.add(String(p.userId)));
  return [...ids];
};

const describeChild = (user, profile) => ({
  _id: user._id,
  name: fullName(user),
  email: user.email,
  rollNumber: profile?.rollNumber || user.rollNumber || '',
  classId: profile?.class?._id || profile?.class || null,
  className: profile?.class?.className || '',
  academicYear: profile?.class?.academicYear || profile?.academicYear || '',
});

// Returns { child, classId } or sends the error itself and returns null
const loadChild = async (req, res) => {
  const { childId } = req.params;
  if (!mongoose.isValidObjectId(childId)) {
    fail(res, 404, 'Student not found', 'NOT_FOUND');
    return null;
  }
  const allowed = await childIdsOf(req.user);
  if (!allowed.includes(String(childId))) {
    fail(res, 403, 'This student is not linked to your account', 'NOT_YOUR_CHILD');
    return null;
  }
  const user = await User.findOne({ _id: childId, role: 'student' }).select('firstName lastName email rollNumber');
  if (!user) {
    fail(res, 404, 'Student not found', 'NOT_FOUND');
    return null;
  }
  const profile = await StudentProfile.findOne({ userId: childId })
    .select('class rollNumber academicYear')
    .populate('class', 'className academicYear')
    .lean();
  return { user, child: describeChild(user, profile), classId: profile?.class?._id || null };
};

// ---------- data builders (read only) ----------
const examRows = async (childId, classId) => {
  if (!classId) return [];
  const exams = await Exam.find({ class: classId, isPublished: true })
    .sort({ scheduledStartTime: -1 })
    .limit(60)
    .select('title subject examType duration totalMarks scheduledStartTime scheduledEndTime')
    .lean();
  const subs = await ExamSubmission.find({ studentId: childId, examId: { $in: exams.map((e) => e._id) } }).lean();
  const byExam = new Map(subs.map((s) => [String(s.examId), s]));
  const now = Date.now();

  return exams.map((e) => {
    const sub = byExam.get(String(e._id));
    const done = sub && ['submitted', 'graded'].includes(sub.status);
    let state;
    if (done) state = 'completed';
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
      scheduledStartTime: e.scheduledStartTime,
      scheduledEndTime: e.scheduledEndTime,
      state,
      result: done
        ? {
            status: sub.status,
            marksObtained: sub.marksObtained,
            totalMarks: sub.totalMarks,
            percentage: sub.percentage,
            grade: sub.grade,
            result: sub.result,
          }
        : null,
    };
  });
};

const resultRows = async (childId) => {
  const subs = await ExamSubmission.find({ studentId: childId, status: { $in: ['submitted', 'graded'] } })
    .sort({ submittedAt: -1 })
    .limit(100)
    .populate('examId', 'title subject examType')
    .lean();
  return subs.map((s) => ({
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
};

const assignmentRows = async (childId, classId) => {
  if (!classId) return [];
  const list = await Assignment.find({ class: classId })
    .sort({ dueDate: -1 })
    .limit(100)
    .select('title subject description dueDate totalMarks')
    .lean();
  const subs = await AssignmentSubmission.find({ assignment: { $in: list.map((a) => a._id) }, student: childId }).lean();
  const byAssignment = new Map(subs.map((s) => [String(s.assignment), s]));
  const now = Date.now();

  return list.map((a) => {
    const s = byAssignment.get(String(a._id));
    let state;
    if (s && s.marks !== undefined && s.marks !== null) state = 'graded';
    else if (s) state = 'submitted';
    else if (new Date(a.dueDate).getTime() < now) state = 'overdue';
    else state = 'pending';

    return {
      _id: a._id,
      title: a.title,
      subject: a.subject,
      description: a.description,
      dueDate: a.dueDate,
      totalMarks: a.totalMarks,
      state,
      submission: s
        ? {
            submittedAt: s.submittedAt,
            isLate: !!s.isLate,
            marks: s.marks,
            feedback: s.feedback || '',
          }
        : null,
    };
  });
};

const liveRows = async (classId) => {
  if (!classId) return [];
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  return LiveClass.find({
    class: classId,
    status: { $ne: 'cancelled' },
    $or: [{ scheduledEndTime: { $gte: since } }, { status: { $in: ['started', 'ongoing'] } }],
  })
    .sort({ scheduledStartTime: 1 })
    .limit(40)
    .select('title description subject teacherName scheduledStartTime scheduledEndTime duration status')
    .lean();
};

// ==================== ROUTE HANDLERS ====================
exports.listChildren = async (req, res) => {
  try {
    const ids = await childIdsOf(req.user);
    const users = await User.find({ _id: { $in: ids }, role: 'student' })
      .select('firstName lastName email rollNumber')
      .sort({ firstName: 1 });
    const profiles = await StudentProfile.find({ userId: { $in: users.map((u) => u._id) } })
      .select('userId class rollNumber academicYear')
      .populate('class', 'className academicYear')
      .lean();
    const byUser = new Map(profiles.map((p) => [String(p.userId), p]));

    res.json({ success: true, data: users.map((u) => describeChild(u, byUser.get(String(u._id)))) });
  } catch (error) {
    serverError(res, 'Load children', error);
  }
};

exports.getSummary = async (req, res) => {
  try {
    const ctx = await loadChild(req, res);
    if (!ctx) return;
    const { child, classId } = ctx;

    const [exams, results, assignments, live] = await Promise.all([
      examRows(child._id, classId),
      resultRows(child._id),
      assignmentRows(child._id, classId),
      liveRows(classId),
    ]);

    // A result counts once every written answer has been marked
    const final = results.filter((r) => r.status === 'graded' && r.result !== 'pending');
    const passed = final.filter((r) => r.result === 'pass').length;
    const average = final.length ? round2(final.reduce((s, r) => s + (r.percentage || 0), 0) / final.length) : null;

    const bySubject = new Map();
    final.forEach((r) => {
      const key = r.subject || 'General';
      const cur = bySubject.get(key) || { subject: key, total: 0, count: 0 };
      cur.total += r.percentage || 0;
      cur.count += 1;
      bySubject.set(key, cur);
    });
    const subjects = [...bySubject.values()]
      .map((s) => ({ subject: s.subject, average: round2(s.total / s.count), exams: s.count }))
      .sort((a, b) => b.average - a.average);

    const trend = final
      .slice(0, 8)
      .reverse()
      .map((r) => ({ title: r.examTitle, percentage: r.percentage, submittedAt: r.submittedAt }));

    const now = Date.now();
    const count = (state) => assignments.filter((a) => a.state === state).length;

    res.json({
      success: true,
      data: {
        child,
        stats: {
          examsTaken: results.length,
          average,
          passed,
          failed: final.length - passed,
          awaitingMarks: results.length - final.length,
        },
        assignmentStats: {
          total: assignments.length,
          pending: count('pending'),
          overdue: count('overdue'),
          submitted: count('submitted'),
          graded: count('graded'),
        },
        subjects,
        trend,
        recentResults: results.slice(0, 5),
        upcomingExams: exams
          .filter((e) => ['upcoming', 'open', 'in_progress'].includes(e.state))
          .sort((a, b) => new Date(a.scheduledStartTime) - new Date(b.scheduledStartTime))
          .slice(0, 4),
        dueAssignments: assignments
          .filter((a) => ['pending', 'overdue'].includes(a.state))
          .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
          .slice(0, 4),
        nextClasses: live
          .filter((c) => ['started', 'ongoing'].includes(c.status) || new Date(c.scheduledStartTime).getTime() >= now)
          .slice(0, 4),
      },
    });
  } catch (error) {
    serverError(res, 'Load summary', error);
  }
};

exports.getResults = async (req, res) => {
  try {
    const ctx = await loadChild(req, res);
    if (!ctx) return;
    res.json({ success: true, data: await resultRows(ctx.child._id) });
  } catch (error) {
    serverError(res, 'Load results', error);
  }
};

exports.getExams = async (req, res) => {
  try {
    const ctx = await loadChild(req, res);
    if (!ctx) return;
    res.json({ success: true, data: await examRows(ctx.child._id, ctx.classId) });
  } catch (error) {
    serverError(res, 'Load exams', error);
  }
};

exports.getAssignments = async (req, res) => {
  try {
    const ctx = await loadChild(req, res);
    if (!ctx) return;
    res.json({ success: true, data: await assignmentRows(ctx.child._id, ctx.classId) });
  } catch (error) {
    serverError(res, 'Load assignments', error);
  }
};

exports.getLiveClasses = async (req, res) => {
  try {
    const ctx = await loadChild(req, res);
    if (!ctx) return;
    res.json({ success: true, data: await liveRows(ctx.classId) });
  } catch (error) {
    serverError(res, 'Load live classes', error);
  }
};

// Report card PDF of one child (same document the student gets)
exports.reportCardPdf = async (req, res) => {
  try {
    const ctx = await loadChild(req, res);
    if (!ctx) return;
    const { user, child } = ctx;

    const subs = await ExamSubmission.find({ studentId: child._id, status: { $in: ['submitted', 'graded'] } })
      .sort({ submittedAt: -1 })
      .populate('examId', 'title subject')
      .lean();

    const rows = subs.map((s) => ({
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

    const filename = `report_card_${fileSafe(child.name)}.pdf`;
    const doc = pdf.newDoc(filename);
    pdf.buildStudentPdf(doc, {
      student: { name: child.name, rollNumber: child.rollNumber, email: user.email },
      className: child.className ? `${child.className} (${child.academicYear})` : '',
      rows,
    });
    pdf.addFooters(doc, `Report card - ${child.name}`);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    doc.pipe(res);
    doc.end();
  } catch (error) {
    serverError(res, 'Create PDF', error);
  }
};
