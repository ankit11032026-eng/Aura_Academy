const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const Note = require('../models/Note');
const LiveClass = require('../models/LiveClass');
const Class = require('../models/Class');
const StudentProfile = require('../models/StudentProfile');
const { Assignment, AssignmentSubmission } = require('../models/Assignment');

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

// ---------- helpers ----------
const fail = (res, status, message, code = 'ERROR') =>
  res.status(status).json({ success: false, message, code });

const serverError = (res, label, error) => {
  console.error(`${label}:`, error);
  const detail = process.env.NODE_ENV === 'development' ? ` (${error.message})` : '';
  return fail(res, 500, `${label} failed${detail}`, 'SERVER_ERROR');
};

const removeFile = (folder, key) => {
  if (!key) return;
  fs.unlink(path.join(UPLOAD_ROOT, folder, path.basename(key)), () => {});
};

const classExists = async (classId) =>
  mongoose.isValidObjectId(classId) && !!(await Class.exists({ _id: classId }));

const studentClassId = async (req) => {
  const profile = await StudentProfile.findOne({ userId: req.user._id }).select('class');
  return profile?.class || null;
};

const isOwnerOrAdmin = (ownerId, user) =>
  user.role === 'admin' || String(ownerId) === String(user._id);

const NOTE_TYPES = {
  '.pdf': 'PDF', '.ppt': 'PPTX', '.pptx': 'PPTX', '.doc': 'DOCX', '.docx': 'DOCX',
  '.jpg': 'IMAGE', '.jpeg': 'IMAGE', '.png': 'IMAGE',
};

// ==================== NOTES ====================
exports.createNote = async (req, res) => {
  const file = req.file;
  try {
    const { title, description = '', subject, chapter = '', classId } = req.body;
    if (!file) return fail(res, 400, 'Please choose a file to upload', 'FILE_REQUIRED');
    if (!title?.trim() || !subject?.trim()) {
      removeFile('notes', file.filename);
      return fail(res, 400, 'Title and subject are required', 'MISSING_FIELDS');
    }
    if (!(await classExists(classId))) {
      removeFile('notes', file.filename);
      return fail(res, 404, 'Class not found. Check the Class ID.', 'CLASS_NOT_FOUND');
    }

    const ext = path.extname(file.filename).toLowerCase();
    const note = await Note.create({
      title: title.trim(),
      description,
      subject: subject.trim(),
      chapter: chapter.trim(),
      class: classId,
      fileType: NOTE_TYPES[ext] || 'MIXED',
      fileSize: file.size,
      fileName: file.originalname,
      fileUrl: `/uploads/notes/${file.filename}`,
      fileKey: file.filename,
      uploadedBy: req.user._id,
      createdBy: req.user._id,
      status: 'published',
      visibility: 'class',
    });

    res.status(201).json({ success: true, message: 'Note uploaded', data: note });
  } catch (error) {
    if (file) removeFile('notes', file.filename);
    serverError(res, 'Upload note', error);
  }
};

exports.getNotes = async (req, res) => {
  try {
    const query = { status: 'published' };
    if (req.user.role === 'teacher') query.uploadedBy = req.user._id;
    if (req.user.role === 'student') {
      const classId = await studentClassId(req);
      if (!classId) return res.json({ success: true, data: [] });
      query.class = classId;
    }

    const notes = await Note.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .select('title subject chapter fileName fileUrl fileType fileSize class createdAt')
      .populate('class', 'className');

    res.json({ success: true, data: notes });
  } catch (error) {
    serverError(res, 'Load notes', error);
  }
};

exports.deleteNote = async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) return fail(res, 404, 'Note not found', 'NOT_FOUND');
    if (!isOwnerOrAdmin(note.uploadedBy, req.user)) {
      return fail(res, 403, 'Not authorized to delete this note', 'UNAUTHORIZED');
    }
    removeFile('notes', note.fileKey);
    await note.deleteOne();
    res.json({ success: true, message: 'Note deleted' });
  } catch (error) {
    serverError(res, 'Delete note', error);
  }
};

// ==================== ASSIGNMENTS ====================
exports.createAssignment = async (req, res) => {
  const file = req.file;
  const cleanup = () => file && removeFile('assignments', file.filename);
  try {
    const { title, description = '', subject, classId, dueDate, totalMarks } = req.body;
    if (!title?.trim() || !subject?.trim() || !dueDate) {
      cleanup();
      return fail(res, 400, 'Title, subject and due date are required', 'MISSING_FIELDS');
    }
    if (Number.isNaN(new Date(dueDate).getTime())) {
      cleanup();
      return fail(res, 400, 'Due date is not valid', 'INVALID_DATE');
    }
    if (!(await classExists(classId))) {
      cleanup();
      return fail(res, 404, 'Class not found. Check the Class ID.', 'CLASS_NOT_FOUND');
    }

    const assignment = await Assignment.create({
      title: title.trim(),
      description,
      subject: subject.trim(),
      class: classId,
      dueDate: new Date(dueDate),
      totalMarks: Number(totalMarks) > 0 ? Number(totalMarks) : 10,
      attachment: file
        ? {
            fileName: file.originalname,
            fileUrl: `/uploads/assignments/${file.filename}`,
            fileKey: file.filename,
          }
        : undefined,
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, message: 'Assignment created', data: assignment });
  } catch (error) {
    cleanup();
    serverError(res, 'Create assignment', error);
  }
};

exports.getAssignments = async (req, res) => {
  try {
    const query = {};
    if (req.user.role === 'teacher') query.createdBy = req.user._id;
    if (req.user.role === 'student') {
      const classId = await studentClassId(req);
      if (!classId) return res.json({ success: true, data: [] });
      query.class = classId;
    }

    const assignments = await Assignment.find(query)
      .sort({ dueDate: -1 })
      .limit(100)
      .populate('class', 'className')
      .lean();
    const ids = assignments.map((a) => a._id);

    if (req.user.role === 'student') {
      const mine = await AssignmentSubmission.find({ assignment: { $in: ids }, student: req.user._id }).lean();
      const byAssignment = new Map(mine.map((s) => [String(s.assignment), s]));
      assignments.forEach((a) => {
        a.mySubmission = byAssignment.get(String(a._id)) || null;
      });
    } else {
      const counts = await AssignmentSubmission.aggregate([
        { $match: { assignment: { $in: ids } } },
        { $group: { _id: '$assignment', count: { $sum: 1 } } },
      ]);
      const byAssignment = new Map(counts.map((c) => [String(c._id), c.count]));
      assignments.forEach((a) => {
        a.submissionCount = byAssignment.get(String(a._id)) || 0;
      });
    }

    res.json({ success: true, data: assignments });
  } catch (error) {
    serverError(res, 'Load assignments', error);
  }
};

exports.deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return fail(res, 404, 'Assignment not found', 'NOT_FOUND');
    if (!isOwnerOrAdmin(assignment.createdBy, req.user)) {
      return fail(res, 403, 'Not authorized to delete this assignment', 'UNAUTHORIZED');
    }

    const submissions = await AssignmentSubmission.find({ assignment: assignment._id });
    submissions.forEach((s) => removeFile('submissions', s.fileKey));
    await AssignmentSubmission.deleteMany({ assignment: assignment._id });
    removeFile('assignments', assignment.attachment?.fileKey);
    await assignment.deleteOne();

    res.json({ success: true, message: 'Assignment deleted' });
  } catch (error) {
    serverError(res, 'Delete assignment', error);
  }
};

exports.submitAssignment = async (req, res) => {
  const file = req.file;
  const cleanup = () => file && removeFile('submissions', file.filename);
  try {
    if (!file) return fail(res, 400, 'Please choose a file to submit', 'FILE_REQUIRED');

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      cleanup();
      return fail(res, 404, 'Assignment not found', 'NOT_FOUND');
    }

    const classId = await studentClassId(req);
    if (!classId || String(classId) !== String(assignment.class)) {
      cleanup();
      return fail(res, 403, 'This assignment is not for your class', 'WRONG_CLASS');
    }

    const existing = await AssignmentSubmission.findOne({
      assignment: assignment._id,
      student: req.user._id,
    });
    if (existing?.gradedAt) {
      cleanup();
      return fail(res, 400, 'This submission is already graded and cannot be changed', 'ALREADY_GRADED');
    }

    const data = {
      fileName: file.originalname,
      fileUrl: `/uploads/submissions/${file.filename}`,
      fileKey: file.filename,
      comment: req.body.comment || '',
      submittedAt: new Date(),
      isLate: new Date() > assignment.dueDate,
    };

    let submission;
    if (existing) {
      removeFile('submissions', existing.fileKey);
      Object.assign(existing, data);
      submission = await existing.save();
    } else {
      submission = await AssignmentSubmission.create({
        assignment: assignment._id,
        student: req.user._id,
        ...data,
      });
    }

    res.status(201).json({ success: true, message: 'Assignment submitted', data: submission });
  } catch (error) {
    cleanup();
    serverError(res, 'Submit assignment', error);
  }
};

exports.getSubmissions = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return fail(res, 404, 'Assignment not found', 'NOT_FOUND');
    if (!isOwnerOrAdmin(assignment.createdBy, req.user)) {
      return fail(res, 403, 'Not authorized to view these submissions', 'UNAUTHORIZED');
    }

    const submissions = await AssignmentSubmission.find({ assignment: assignment._id })
      .sort({ submittedAt: -1 })
      .populate('student', 'firstName lastName email');

    res.json({ success: true, data: submissions });
  } catch (error) {
    serverError(res, 'Load submissions', error);
  }
};

exports.gradeSubmission = async (req, res) => {
  try {
    const submission = await AssignmentSubmission.findById(req.params.submissionId).populate('assignment');
    if (!submission) return fail(res, 404, 'Submission not found', 'NOT_FOUND');
    if (!isOwnerOrAdmin(submission.assignment.createdBy, req.user)) {
      return fail(res, 403, 'Not authorized to grade this submission', 'UNAUTHORIZED');
    }

    const marks = Number(req.body.marks);
    const total = submission.assignment.totalMarks;
    if (req.body.marks === '' || Number.isNaN(marks) || marks < 0 || marks > total) {
      return fail(res, 400, `Marks must be a number between 0 and ${total}`, 'INVALID_MARKS');
    }

    submission.marks = marks;
    submission.feedback = req.body.feedback || '';
    submission.gradedAt = new Date();
    await submission.save();

    res.json({ success: true, message: 'Graded', data: submission });
  } catch (error) {
    serverError(res, 'Grade submission', error);
  }
};

// ==================== LIVE CLASSES ====================
exports.createLiveClass = async (req, res) => {
  try {
    const { title, description = '', subject, classId, scheduledStartTime, duration } = req.body;
    if (!title?.trim() || !subject?.trim() || !scheduledStartTime) {
      return fail(res, 400, 'Title, subject and start time are required', 'MISSING_FIELDS');
    }
    const start = new Date(scheduledStartTime);
    if (Number.isNaN(start.getTime())) return fail(res, 400, 'Start time is not valid', 'INVALID_DATE');
    if (!(await classExists(classId))) {
      return fail(res, 404, 'Class not found. Check the Class ID.', 'CLASS_NOT_FOUND');
    }

    const minutes = Math.min(Math.max(parseInt(duration, 10) || 45, 5), 480);
    const roomId = `aura-${uuidv4().replace(/-/g, '').slice(0, 12)}`;
    const domain = process.env.JITSI_DOMAIN || 'meet.jit.si';

    const liveClass = await LiveClass.create({
      classSessionId: `CLASS-${Date.now()}-${roomId.slice(-4).toUpperCase()}`,
      title: title.trim(),
      description,
      class: classId,
      subject: subject.trim(),
      teacherId: req.user._id,
      teacherName: `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim(),
      jitsiRoomId: roomId,
      jitsiDomain: domain,
      jitsiRoom: `https://${domain}/${roomId}`,
      recordingEnabled: false,
      scheduledStartTime: start,
      scheduledEndTime: new Date(start.getTime() + minutes * 60000),
      duration: minutes,
    });

    res.status(201).json({ success: true, message: 'Live class scheduled', data: liveClass });
  } catch (error) {
    serverError(res, 'Schedule live class', error);
  }
};

exports.getLiveClasses = async (req, res) => {
  try {
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const query = {
      $or: [{ scheduledEndTime: { $gte: since } }, { status: { $in: ['started', 'ongoing'] } }],
    };
    if (req.user.role === 'teacher') query.teacherId = req.user._id;
    if (req.user.role === 'student') {
      const classId = await studentClassId(req);
      if (!classId) return res.json({ success: true, data: [] });
      query.class = classId;
      query.status = { $ne: 'cancelled' };
    }

    const classes = await LiveClass.find(query)
      .sort({ scheduledStartTime: -1 })
      .limit(30)
      .select('title description subject teacherName jitsiRoomId jitsiRoom scheduledStartTime scheduledEndTime duration status class')
      .populate('class', 'className');

    res.json({ success: true, data: classes });
  } catch (error) {
    serverError(res, 'Load live classes', error);
  }
};

const findOwnClass = async (req, res) => {
  const liveClass = await LiveClass.findById(req.params.id);
  if (!liveClass) {
    fail(res, 404, 'Live class not found', 'NOT_FOUND');
    return null;
  }
  if (!isOwnerOrAdmin(liveClass.teacherId, req.user)) {
    fail(res, 403, 'Not authorized for this live class', 'UNAUTHORIZED');
    return null;
  }
  return liveClass;
};

exports.startLiveClass = async (req, res) => {
  try {
    const liveClass = await findOwnClass(req, res);
    if (!liveClass) return;
    if (['ended', 'cancelled'].includes(liveClass.status)) {
      return fail(res, 400, `This class is already ${liveClass.status}`, 'INVALID_STATE');
    }
    if (liveClass.status === 'scheduled') await liveClass.startClass();
    res.json({ success: true, message: 'Class started', data: liveClass });
  } catch (error) {
    serverError(res, 'Start live class', error);
  }
};

exports.endLiveClass = async (req, res) => {
  try {
    const liveClass = await findOwnClass(req, res);
    if (!liveClass) return;
    if (liveClass.status !== 'ended') await liveClass.endClass();
    res.json({ success: true, message: 'Class ended', data: liveClass });
  } catch (error) {
    serverError(res, 'End live class', error);
  }
};

exports.deleteLiveClass = async (req, res) => {
  try {
    const liveClass = await findOwnClass(req, res);
    if (!liveClass) return;
    if (['started', 'ongoing'].includes(liveClass.status)) {
      return fail(res, 400, 'End the class before removing it', 'INVALID_STATE');
    }
    await liveClass.deleteOne();
    res.json({ success: true, message: 'Live class removed' });
  } catch (error) {
    serverError(res, 'Remove live class', error);
  }
};
