const mongoose = require('mongoose');
const User = require('../models/User');
const Class = require('../models/Class');
const StudentProfile = require('../models/StudentProfile');
const { generateToken, generateRefreshToken, verifyRefreshToken } = require('../middleware/authMiddleware');
const { validationResult } = require('express-validator');

/**
 * Super Admin Registration
 * @route POST /api/auth/admin/register
 * @access Public (requires system key)
 */
exports.registerAdmin = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password, firstName, lastName, systemKey } = req.body;

    // Verify system key
    if (systemKey !== process.env.SYSTEM_KEY) {
      return res.status(403).json({
        success: false,
        message: 'Invalid system key. Super admin registration denied.',
        code: 'INVALID_SYSTEM_KEY',
      });
    }

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email, role: 'admin' });
    if (existingAdmin) {
      return res.status(409).json({
        success: false,
        message: 'Admin with this email already exists',
        code: 'ADMIN_EXISTS',
      });
    }

    // Create new admin user
    const newAdmin = new User({
      email,
      password,
      firstName,
      lastName,
      role: 'admin',
      isVerified: true,
      isActive: true,
    });

    await newAdmin.save();

    const token = generateToken(newAdmin._id, newAdmin.role);
    const refreshToken = generateRefreshToken(newAdmin._id, newAdmin.role);

    res.status(201).json({
      success: true,
      message: 'Super Admin registered successfully',
      data: {
        user: newAdmin.getPublicProfile(),
        token,
        refreshToken,
      },
    });
  } catch (error) {
    console.error('Admin registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Admin registration failed',
      code: 'REGISTRATION_ERROR',
      error: error.message,
    });
  }
};

/**
 * Teacher Registration
 * @route POST /api/auth/teacher/register
 * @access Admin
 */
exports.registerTeacher = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password, firstName, lastName, staffId, subjects, phone } = req.body;

    // Check if teacher already exists
    const existingTeacher = await User.findOne({ email });
    if (existingTeacher) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists',
        code: 'EMAIL_EXISTS',
      });
    }

    // Check if staffId is unique
    const existingStaff = await User.findOne({ staffId });
    if (existingStaff) {
      return res.status(409).json({
        success: false,
        message: 'Staff ID already exists',
        code: 'STAFF_ID_EXISTS',
      });
    }

    // Create new teacher
    const newTeacher = new User({
      email,
      password,
      firstName,
      lastName,
      phone,
      staffId,
      role: 'teacher',
      isVerified: true,
      isActive: true,
      createdBy: req.user._id,
    });

    await newTeacher.save();

    res.status(201).json({
      success: true,
      message: 'Teacher registered successfully',
      data: {
        user: newTeacher.getPublicProfile(),
        staffId: newTeacher.staffId,
      },
    });
  } catch (error) {
    console.error('Teacher registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Teacher registration failed',
      code: 'REGISTRATION_ERROR',
      error: error.message,
    });
  }
};

/**
 * Student Registration
 * @route POST /api/auth/student/register
 * @access Public or Admin
 */
exports.registerStudent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password, firstName, lastName, rollNumber, classId, academicYear, dateOfBirth } = req.body;

    // The class must exist (created by the admin)
    if (!mongoose.isValidObjectId(classId) || !(await Class.exists({ _id: classId }))) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid class',
        code: 'INVALID_CLASS',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists',
        code: 'EMAIL_EXISTS',
      });
    }

    // Created as "pending": the student cannot log in until an admin approves
    const newStudent = new User({
      email,
      password,
      firstName,
      lastName,
      role: 'student',
      rollNumber,
      isVerified: false,
      isActive: true,
      approvalStatus: 'pending',
    });
    await newStudent.save();

    try {
      await new StudentProfile({
        userId: newStudent._id,
        rollNumber,
        class: classId,
        academicYear,
        dateOfBirth,
        status: 'active',
      }).save();
    } catch (profileError) {
      // Do not leave a half-created account behind
      await User.deleteOne({ _id: newStudent._id });
      throw profileError;
    }

    res.status(201).json({
      success: true,
      message: 'Registration received. You can log in once the admin approves your account.',
      data: { approvalStatus: 'pending' },
    });
  } catch (error) {
    console.error('Student registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Student registration failed',
      code: 'REGISTRATION_ERROR',
      error: error.message,
    });
  }
};

/**
 * Universal Login
 * @route POST /api/auth/login
 * @access Public
 */
exports.login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user by credentials
    const user = await User.findByCredentials(email, password);

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate tokens
    const token = generateToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id, user.role);

    // Set refresh token in cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: user.getPublicProfile(),
        token,
        refreshToken,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({
      success: false,
      message: error.message || 'Login failed',
      code: 'LOGIN_FAILED',
    });
  }
};

/**
 * Refresh Token
 * @route POST /api/auth/refresh-token
 * @access Public
 */
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body || req.cookies;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token is required',
        code: 'NO_REFRESH_TOKEN',
      });
    }

    // Verify refresh token
    const decoded = verifyRefreshToken(refreshToken);

    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token',
        code: 'INVALID_REFRESH_TOKEN',
      });
    }

    // Get user
    const user = await User.findById(decoded.id);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive',
        code: 'USER_NOT_FOUND',
      });
    }

    // Generate new tokens
    const newToken = generateToken(user._id, user.role);
    const newRefreshToken = generateRefreshToken(user._id, user.role);

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        token: newToken,
        refreshToken: newRefreshToken,
      },
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({
      success: false,
      message: 'Token refresh failed',
      code: 'REFRESH_ERROR',
      error: error.message,
    });
  }
};

/**
 * Get Current User Profile
 * @route GET /api/auth/me
 * @access Authenticated
 */
exports.getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND',
      });
    }

    res.status(200).json({
      success: true,
      data: user.getPublicProfile(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user profile',
      code: 'FETCH_ERROR',
      error: error.message,
    });
  }
};

/**
 * Logout
 * @route POST /api/auth/logout
 * @access Authenticated
 */
exports.logout = async (req, res) => {
  try {
    // Clear cookies
    res.clearCookie('refreshToken');
    res.clearCookie('token');

    // Optional: Add token to blacklist in Redis/Database
    // This would require additional setup

    res.status(200).json({
      success: true,
      message: 'Logout successful',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Logout failed',
      code: 'LOGOUT_ERROR',
      error: error.message,
    });
  }
};

/**
 * Update User Profile
 * @route PUT /api/auth/profile
 * @access Authenticated
 */
exports.updateProfile = async (req, res) => {
  try {
    const { firstName, lastName, avatar, bio, phone, dateOfBirth, preferences } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        firstName: firstName || req.user.firstName,
        lastName: lastName || req.user.lastName,
        avatar: avatar || req.user.avatar,
        bio: bio !== undefined ? bio : req.user.bio,
        phone: phone || req.user.phone,
        dateOfBirth: dateOfBirth || req.user.dateOfBirth,
        preferences: preferences || req.user.preferences,
      },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user.getPublicProfile(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Profile update failed',
      code: 'UPDATE_ERROR',
      error: error.message,
    });
  }
};

/**
 * Change Password
 * @route POST /api/auth/change-password
 * @access Authenticated
 */
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New passwords do not match',
        code: 'PASSWORD_MISMATCH',
      });
    }

    // Get user with password field
    const user = await User.findById(req.user._id).select('+password');

    // Verify current password
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
        code: 'INVALID_PASSWORD',
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Password change failed',
      code: 'CHANGE_ERROR',
      error: error.message,
    });
  }
};

module.exports = exports;
