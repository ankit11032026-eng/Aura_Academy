/**
 * Role-Based Access Control (RBAC) Middleware
 * Restricts endpoint access based on user roles
 */

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'NOT_AUTHENTICATED',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${allowedRoles.join(', ')}. Your role: ${req.user.role}`,
        code: 'INSUFFICIENT_PERMISSIONS',
        requiredRoles: allowedRoles,
        userRole: req.user.role,
      });
    }

    next();
  };
};

/**
 * Admin only middleware
 */
const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required',
      code: 'ADMIN_ONLY',
    });
  }
  next();
};

/**
 * Teacher only middleware
 */
const teacherOnly = (req, res, next) => {
  if (req.user?.role !== 'teacher') {
    return res.status(403).json({
      success: false,
      message: 'Teacher access required',
      code: 'TEACHER_ONLY',
    });
  }
  next();
};

/**
 * Student only middleware
 */
const studentOnly = (req, res, next) => {
  if (req.user?.role !== 'student') {
    return res.status(403).json({
      success: false,
      message: 'Student access required',
      code: 'STUDENT_ONLY',
    });
  }
  next();
};

/**
 * Parent only middleware
 */
const parentOnly = (req, res, next) => {
  if (req.user?.role !== 'parent') {
    return res.status(403).json({
      success: false,
      message: 'Parent access required',
      code: 'PARENT_ONLY',
    });
  }
  next();
};

/**
 * Teacher or Admin middleware
 */
const teacherOrAdmin = (req, res, next) => {
  if (!['teacher', 'admin'].includes(req.user?.role)) {
    return res.status(403).json({
      success: false,
      message: 'Teacher or Admin access required',
      code: 'INSUFFICIENT_ROLE',
    });
  }
  next();
};

/**
 * Check if user owns a resource
 */
const checkResourceOwnership = (resourceOwnerId) => {
  return (req, res, next) => {
    if (req.user._id.toString() !== resourceOwnerId.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this resource',
        code: 'RESOURCE_NOT_OWNED',
      });
    }
    next();
  };
};

/**
 * Permission-based middleware (custom permissions)
 */
const requirePermission = (permission) => {
  return (req, res, next) => {
    // Define permission mapping for roles
    const permissions = {
      admin: [
        'create_user',
        'read_user',
        'update_user',
        'delete_user',
        'manage_classes',
        'manage_exams',
        'manage_notes',
        'view_reports',
        'manage_system',
      ],
      teacher: [
        'create_exam',
        'update_exam',
        'delete_exam',
        'upload_notes',
        'grade_exam',
        'manage_attendance',
        'create_assignment',
        'view_student_progress',
      ],
      student: [
        'take_exam',
        'view_notes',
        'submit_assignment',
        'view_grades',
        'join_class',
        'access_resources',
      ],
      parent: [
        'view_child_progress',
        'view_attendance',
        'view_grades',
        'message_teacher',
        'pay_fees',
      ],
    };

    const userPermissions = permissions[req.user?.role] || [];

    if (!userPermissions.includes(permission)) {
      return res.status(403).json({
        success: false,
        message: `Permission denied: ${permission}`,
        code: 'PERMISSION_DENIED',
        requiredPermission: permission,
      });
    }

    next();
  };
};

/**
 * Class-level authorization
 * Verify user is part of the class
 */
const authorizeClassAccess = (classIdParam = 'classId') => {
  return async (req, res, next) => {
    try {
      const classId = req.params[classIdParam] || req.body[classIdParam];

      if (!classId) {
        return res.status(400).json({
          success: false,
          message: 'Class ID is required',
          code: 'MISSING_CLASS_ID',
        });
      }

      const Class = require('../models/Class');
      const classDoc = await Class.findById(classId);

      if (!classDoc) {
        return res.status(404).json({
          success: false,
          message: 'Class not found',
          code: 'CLASS_NOT_FOUND',
        });
      }

      // Admin has access to all classes
      if (req.user.role === 'admin') {
        req.class = classDoc;
        return next();
      }

      // Check if teacher teaches this class
      if (req.user.role === 'teacher') {
        const teachesClass = classDoc.teachers.some(
          (t) => t.userId.toString() === req.user._id.toString()
        );
        if (!teachesClass) {
          return res.status(403).json({
            success: false,
            message: 'You do not teach this class',
            code: 'NOT_CLASS_TEACHER',
          });
        }
        req.class = classDoc;
        return next();
      }

      // Check if student is in this class
      if (req.user.role === 'student') {
        const isStudent = classDoc.students.some(
          (s) => s.toString() === req.user._id.toString()
        );
        if (!isStudent) {
          return res.status(403).json({
            success: false,
            message: 'You are not a student in this class',
            code: 'NOT_CLASS_STUDENT',
          });
        }
        req.class = classDoc;
        return next();
      }

      return res.status(403).json({
        success: false,
        message: 'Access denied',
        code: 'ACCESS_DENIED',
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Authorization error',
        code: 'AUTH_ERROR',
        error: error.message,
      });
    }
  };
};

/**
 * Rate limiting per role
 */
const rateLimitByRole = (limits = {}) => {
  const requestCounts = new Map();

  return (req, res, next) => {
    const role = req.user?.role || 'guest';
    const limit = limits[role] || limits.default || 100;

    const key = `${req.user?._id || req.ip}:${req.path}`;
    const count = (requestCounts.get(key) || 0) + 1;

    requestCounts.set(key, count);

    // Reset count after 1 minute
    setTimeout(() => requestCounts.delete(key), 60000);

    if (count > limit) {
      return res.status(429).json({
        success: false,
        message: `Rate limit exceeded for ${role} role`,
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: 60,
      });
    }

    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', limit - count);

    next();
  };
};

module.exports = {
  authorizeRoles,
  adminOnly,
  teacherOnly,
  studentOnly,
  parentOnly,
  teacherOrAdmin,
  checkResourceOwnership,
  requirePermission,
  authorizeClassAccess,
  rateLimitByRole,
};
