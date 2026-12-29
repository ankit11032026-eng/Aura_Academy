const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const User = require('../models/User');
const Class = require('../models/Class');
const StudentProfile = require('../models/StudentProfile');

const fail = (res, status, message, code = 'ERROR') =>
  res.status(status).json({ success: false, message, code });

const serverError = (res, label, error) => {
  console.error(`${label}:`, error);
  const detail = process.env.NODE_ENV === 'development' ? ` (${error.message})` : '';
  return fail(res, 500, `${label} failed${detail}`, 'SERVER_ERROR');
};

const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F'];

// ==================== PUBLIC ====================
// Used by the register page and the teacher forms to show a class dropdown
exports.getPublicClasses = async (req, res) => {
  try {
    const classes = await Class.find({ isActive: { $ne: false } })
      .sort({ academicYear: -1, classNumber: 1, section: 1 })
      .select('className academicYear');
    res.json({ success: true, data: classes });
  } catch (error) {
    serverError(res, 'Load classes', error);
  }
};

// ==================== CLASSES ====================
exports.createClass = async (req, res) => {
  try {
    const classNumber = Number(req.body.classNumber);
    const section = String(req.body.section || 'A').toUpperCase();
    const academicYear = String(req.body.academicYear || '').trim();

    if (!Number.isInteger(classNumber) || classNumber < 1 || classNumber > 12) {
      return fail(res, 400, 'Class must be a number from 1 to 12', 'INVALID_CLASS_NUMBER');
    }
    if (!SECTIONS.includes(section)) {
      return fail(res, 400, 'Section must be A, B, C, D, E or F', 'INVALID_SECTION');
    }
    if (!/^\d{4}-\d{4}$/.test(academicYear)) {
      return fail(res, 400, 'Academic year must look like 2026-2027', 'INVALID_YEAR');
    }

    const duplicate = await Class.findOne({ classNumber, section, academicYear });
    if (duplicate) {
      return fail(res, 409, 'This class already exists', 'CLASS_EXISTS');
    }

    const created = await Class.create({
      className: `Class ${classNumber}-${section}`,
      classNumber,
      section,
      academicYear,
    });

    res.status(201).json({ success: true, message: 'Class created', data: created });
  } catch (error) {
    serverError(res, 'Create class', error);
  }
};

exports.getClasses = async (req, res) => {
  try {
    const classes = await Class.find()
      .sort({ academicYear: -1, classNumber: 1, section: 1 })
      .select('className classNumber section academicYear')
      .lean();

    const counts = await StudentProfile.aggregate([{ $group: { _id: '$class', count: { $sum: 1 } } }]);
    const byClass = new Map(counts.map((c) => [String(c._id), c.count]));
    classes.forEach((c) => {
      c.studentCount = byClass.get(String(c._id)) || 0;
    });

    res.json({ success: true, data: classes });
  } catch (error) {
    serverError(res, 'Load classes', error);
  }
};

exports.deleteClass = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Class not found', 'NOT_FOUND');
    if (await StudentProfile.exists({ class: req.params.id })) {
      return fail(res, 400, 'This class has students. Move or remove them first.', 'CLASS_HAS_STUDENTS');
    }
    const result = await Class.deleteOne({ _id: req.params.id });
    if (!result.deletedCount) return fail(res, 404, 'Class not found', 'NOT_FOUND');
    res.json({ success: true, message: 'Class deleted' });
  } catch (error) {
    serverError(res, 'Delete class', error);
  }
};

// ==================== STUDENT APPROVALS ====================
exports.getStudents = async (req, res) => {
  try {
    const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
    const filter = { role: 'student' };
    if (status === 'approved') filter.approvalStatus = { $nin: ['pending', 'rejected'] };
    else filter.approvalStatus = status;

    const students = await User.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .select('firstName lastName email rollNumber approvalStatus createdAt')
      .lean();

    const profiles = await StudentProfile.find({ userId: { $in: students.map((s) => s._id) } })
      .select('userId class academicYear')
      .populate('class', 'className academicYear')
      .lean();
    const byUser = new Map(profiles.map((p) => [String(p.userId), p]));

    students.forEach((s) => {
      const p = byUser.get(String(s._id));
      s.className = p?.class?.className || '';
      s.academicYear = p?.academicYear || p?.class?.academicYear || '';
    });

    res.json({ success: true, data: students });
  } catch (error) {
    serverError(res, 'Load students', error);
  }
};

const setStudentStatus = (approvalStatus, message) => async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Student not found', 'NOT_FOUND');

    const update =
      approvalStatus === 'approved'
        ? { approvalStatus, isActive: true, isVerified: true }
        : { approvalStatus, isActive: false };

    const student = await User.findOneAndUpdate({ _id: req.params.id, role: 'student' }, update, { new: true });
    if (!student) return fail(res, 404, 'Student not found', 'NOT_FOUND');

    res.json({ success: true, message });
  } catch (error) {
    serverError(res, 'Update student', error);
  }
};

exports.approveStudent = setStudentStatus('approved', 'Student approved. They can log in now.');
exports.rejectStudent = setStudentStatus('rejected', 'Student rejected.');

// ==================== TEACHERS ====================
exports.getTeachers = async (req, res) => {
  try {
    const teachers = await User.find({ role: 'teacher' })
      .sort({ createdAt: -1 })
      .select('firstName lastName email staffId phone isActive createdAt');
    res.json({ success: true, data: teachers });
  } catch (error) {
    serverError(res, 'Load teachers', error);
  }
};

exports.createTeacher = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return fail(res, 400, errors.array()[0].msg, 'VALIDATION_ERROR');
    }

    const { email, password, firstName, lastName, phone } = req.body;

    if (await User.findOne({ email })) {
      return fail(res, 409, 'User with this email already exists', 'EMAIL_EXISTS');
    }

    // Staff ID is optional: generate one when left empty
    let staffId = (req.body.staffId || '').trim();
    if (staffId) {
      if (await User.findOne({ staffId })) return fail(res, 409, 'Staff ID already exists', 'STAFF_ID_EXISTS');
    } else {
      do {
        staffId = `T${Math.floor(1000 + Math.random() * 9000)}`;
      } while (await User.findOne({ staffId }));
    }

    const teacher = new User({
      email,
      password,
      firstName,
      lastName,
      phone: phone || undefined,
      staffId,
      role: 'teacher',
      isVerified: true,
      isActive: true,
      approvalStatus: 'approved',
      createdBy: req.user._id,
    });
    await teacher.save();

    res.status(201).json({
      success: true,
      message: 'Teacher account created',
      data: { _id: teacher._id, email: teacher.email, staffId: teacher.staffId },
    });
  } catch (error) {
    serverError(res, 'Create teacher', error);
  }
};

exports.setTeacherActive = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Teacher not found', 'NOT_FOUND');
    const isActive = req.body.isActive === true || req.body.isActive === 'true';

    const teacher = await User.findOneAndUpdate({ _id: req.params.id, role: 'teacher' }, { isActive }, { new: true });
    if (!teacher) return fail(res, 404, 'Teacher not found', 'NOT_FOUND');

    res.json({ success: true, message: isActive ? 'Teacher activated' : 'Teacher deactivated' });
  } catch (error) {
    serverError(res, 'Update teacher', error);
  }
};
