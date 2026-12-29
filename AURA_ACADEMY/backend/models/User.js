const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    // Basic Information
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
      index: true,
    },
    phone: {
      type: String,
      required: false,
      unique: true,
      sparse: true, // Allows null values without duplicate errors
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Don't return password by default
    },

    // Profile Information
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    avatar: {
      type: String,
      default: null, // URL to profile picture
    },
    bio: {
      type: String,
      maxlength: 500,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      required: false,
    },

    // Role-based Access Control
    role: {
      type: String,
      enum: ['admin', 'teacher', 'student', 'parent'],
      required: [true, 'Role is required'],
      default: 'student',
      index: true,
    },

    // Account Status
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    // Students start as 'pending' until an admin approves them.
    // Existing accounts default to 'approved'.
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
      index: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationToken: {
      type: String,
      default: null,
    },
    verificationTokenExpiry: {
      type: Date,
      default: null,
    },

    // Security
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    accountLockedUntil: {
      type: Date,
      default: null,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    passwordResetToken: {
      type: String,
      default: null,
    },
    passwordResetExpiry: {
      type: Date,
      default: null,
    },

    // Two-Factor Authentication
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    twoFactorSecret: {
      type: String,
      default: null,
      select: false,
    },

    // Preferences
    preferences: {
      emailNotifications: { type: Boolean, default: true },
      smsNotifications: { type: Boolean, default: true },
      darkMode: { type: Boolean, default: true },
      language: { type: String, default: 'English' },
    },

    // Metadata
    deviceTokens: [
      {
        token: String,
        deviceType: String, // 'web', 'ios', 'android'
        addedAt: { type: Date, default: Date.now },
      },
    ],
    ipAddresses: [
      {
        ip: String,
        lastActive: { type: Date, default: Date.now },
      },
    ],

    // Additional fields for specific roles (will be overridden in role-specific models)
    staffId: String, // For teachers
    rollNumber: String, // For students
    linkedStudent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null, // Parent links to student
    },

    // Audit
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

// Indexes for better query performance
userSchema.index({ email: 1, role: 1 });
userSchema.index({ isActive: 1, role: 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ 'preferences.language': 1 });

// Pre-save hook: Hash password before saving
userSchema.pre('save', async function (next) {
  // Only hash if password is modified
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_ROUNDS || 10));
    this.password = await bcrypt.hash(this.password, salt);
    if (!this.isNew) {
      this.passwordChangedAt = new Date();
    }
    next();
  } catch (error) {
    next(error);
  }
});

// Pre-save hook: Update updatedAt
userSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

// Instance method: Compare password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Instance method: Get public user profile
userSchema.methods.getPublicProfile = function () {
  return {
    id: this._id,
    firstName: this.firstName,
    lastName: this.lastName,
    email: this.email,
    avatar: this.avatar,
    bio: this.bio,
    role: this.role,
    createdAt: this.createdAt,
  };
};

// Instance method: Check if account is locked
userSchema.methods.isAccountLocked = function () {
  return this.accountLockedUntil && this.accountLockedUntil > new Date();
};

// Instance method: Increment failed login attempts
userSchema.methods.incLoginAttempts = async function () {
  // Reset attempts if lock has expired
  if (this.accountLockedUntil && this.accountLockedUntil < new Date()) {
    return this.updateOne({
      $set: { failedLoginAttempts: 1, accountLockedUntil: null },
    });
  }

  // Increment attempts, and lock if exceeds max
  const updates = { $inc: { failedLoginAttempts: 1 } };
  const maxAttempts = parseInt(process.env.MAX_LOGIN_ATTEMPTS || 5);

  if (this.failedLoginAttempts + 1 >= maxAttempts && !this.isAccountLocked()) {
    updates.$set = {
      accountLockedUntil: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes
    };
  }

  return this.updateOne(updates);
};

// Instance method: Reset login attempts
userSchema.methods.resetLoginAttempts = async function () {
  return this.updateOne({
    $set: { failedLoginAttempts: 0, accountLockedUntil: null },
  });
};

// Static method: Find user and check credentials
userSchema.statics.findByCredentials = async function (email, password) {
  const user = await this.findOne({ email }).select('+password');

  if (!user) {
    throw new Error('Invalid login credentials');
  }

  if (!user.isActive) {
    throw new Error(
      user.approvalStatus === 'rejected'
        ? 'Your registration was not approved. Please contact your school.'
        : 'Account is deactivated'
    );
  }

  if (user.isAccountLocked()) {
    throw new Error('Account locked due to multiple failed login attempts');
  }

  const isMatch = await user.matchPassword(password);

  if (!isMatch) {
    await user.incLoginAttempts();
    throw new Error('Invalid login credentials');
  }

  if (user.approvalStatus === 'pending') {
    throw new Error('Your registration is waiting for admin approval. Please try again later.');
  }

  await user.resetLoginAttempts();
  return user;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
