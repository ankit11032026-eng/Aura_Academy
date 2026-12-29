const mongoose = require('mongoose');

const classSchema = new mongoose.Schema(
  {
    // Basic Information
    className: {
      type: String,
      required: [true, 'Class name is required'],
      trim: true,
      // Format: "10 A", "12 B", "Class 5 C"
    },
    classNumber: {
      type: Number,
      required: true,
      enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      index: true,
    },
    section: {
      type: String,
      required: [true, 'Section is required'],
      enum: ['A', 'B', 'C', 'D', 'E', 'F'],
      default: 'A',
    },

    // Academic Year
    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      // Format: "2024-2025"
      index: true,
    },

    // Teachers Assignment
    teachers: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        name: String,
        email: String,
        subject: String,
        role: {
          type: String,
          enum: ['classTeacher', 'subjectTeacher', 'coordinator'],
          default: 'subjectTeacher',
        },
        assignedAt: { type: Date, default: Date.now },
      },
    ],

    // Subjects
    subjects: [
      {
        subjectId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Subject',
        },
        subjectName: {
          type: String,
          required: true,
        },
        subjectCode: String,
        totalMarks: {
          type: Number,
          default: 100,
        },
        passingMarks: {
          type: Number,
          default: 40,
        },
        teacherId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        chapters: [
          {
            chapterId: mongoose.Schema.Types.ObjectId,
            chapterName: String,
            topics: [String],
            curriculum: String,
          },
        ],
      },
    ],

    // Student Information
    totalStudents: {
      type: Number,
      default: 0,
      max: parseInt(process.env.MAX_STUDENTS_PER_CLASS || 100),
    },
    students: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    // Class Schedule
    schedule: [
      {
        day: {
          type: String,
          enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        },
        periods: [
          {
            periodNumber: Number,
            subject: String,
            startTime: String, // "09:00 AM"
            endTime: String, // "10:00 AM"
            room: String,
            teacher: String,
          },
        ],
      },
    ],

    // Class Rules & Policies
    classRules: [
      {
        ruleId: String,
        title: String,
        description: String,
        severity: {
          type: String,
          enum: ['low', 'medium', 'high'],
        },
      },
    ],

    // Attendance Settings
    attendanceSettings: {
      minimumRequired: {
        type: Number,
        default: 75,
        min: 0,
        max: 100,
      },
      warningAt: {
        type: Number,
        default: 80,
      },
      criticalAt: {
        type: Number,
        default: 70,
      },
    },

    // Exam Configuration
    examConfiguration: {
      totalSemester: {
        type: Number,
        default: 2,
        enum: [1, 2, 3, 4],
      },
      gradeSystem: {
        type: String,
        enum: ['PERCENTAGE', 'GRADE_POINT', 'LETTER_GRADE'],
        default: 'PERCENTAGE',
      },
      gradeScaleThresholds: {
        A: { type: Number, default: 90 }, // >= 90
        B: { type: Number, default: 75 }, // 75-89
        C: { type: Number, default: 60 }, // 60-74
        D: { type: Number, default: 40 }, // 40-59
        F: { type: Number, default: 0 }, // < 40
      },
    },

    // Fee Configuration
    feeConfiguration: {
      feeStructure: String, // "monthly", "quarterly", "semester", "annual"
      feeAmount: Number,
      lateFeePercentage: {
        type: Number,
        default: 5,
      },
      discountEligible: Boolean,
      scholarshipAvailable: Boolean,
    },

    // Class Communication
    announcements: [
      {
        title: String,
        content: String,
        postedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        attachments: [String],
        postedAt: { type: Date, default: Date.now },
        visibility: {
          type: String,
          enum: ['everyone', 'teachers', 'parents', 'students'],
          default: 'everyone',
        },
      },
    ],

    // Resources
    resources: [
      {
        resourceId: mongoose.Schema.Types.ObjectId,
        resourceName: String,
        resourceType: {
          type: String,
          enum: ['syllabus', 'blueprint', 'studyMaterial', 'exam_papers'],
        },
        resourceUrl: String,
        uploadedAt: Date,
      },
    ],

    // Status
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['ongoing', 'completed', 'upcoming', 'closed'],
      default: 'ongoing',
    },

    // Timestamps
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
    },
  },
  {
    timestamps: true,
    collection: 'classes',
  }
);

// Indexes
classSchema.index({ classNumber: 1, section: 1, academicYear: 1 });
classSchema.index({ academicYear: 1, isActive: 1 });
classSchema.index({ createdAt: -1 });

// Pre-save hook
classSchema.pre('save', function (next) {
  this.totalStudents = this.students?.length || 0;
  this.updatedAt = new Date();
  next();
});

// Virtual: Get class teacher
classSchema.virtual('classTeacher').get(function () {
  return this.teachers.find((t) => t.role === 'classTeacher');
});

// Instance method: Get class details
classSchema.methods.getClassDetails = function () {
  return {
    _id: this._id,
    className: this.className,
    classNumber: this.classNumber,
    section: this.section,
    academicYear: this.academicYear,
    totalStudents: this.totalStudents,
    totalTeachers: this.teachers.length,
    subjects: this.subjects.map((s) => ({ name: s.subjectName, code: s.subjectCode })),
  };
};

// Instance method: Add teacher to class
classSchema.methods.addTeacher = async function (teacherData) {
  const existingTeacher = this.teachers.find((t) => t.userId.toString() === teacherData.userId.toString());
  if (existingTeacher) {
    throw new Error('Teacher already assigned to this class');
  }
  this.teachers.push(teacherData);
  return this.save();
};

// Instance method: Remove teacher from class
classSchema.methods.removeTeacher = async function (teacherId) {
  this.teachers = this.teachers.filter((t) => t.userId.toString() !== teacherId);
  return this.save();
};

// Instance method: Add subject
classSchema.methods.addSubject = async function (subjectData) {
  this.subjects.push(subjectData);
  return this.save();
};

// Instance method: Enroll student
classSchema.methods.enrollStudent = async function (studentId) {
  if (this.students.includes(studentId)) {
    throw new Error('Student already enrolled');
  }
  if (this.totalStudents >= parseInt(process.env.MAX_STUDENTS_PER_CLASS || 100)) {
    throw new Error('Class is full');
  }
  this.students.push(studentId);
  this.totalStudents = this.students.length;
  return this.save();
};

// Instance method: Remove student
classSchema.methods.removeStudent = async function (studentId) {
  this.students = this.students.filter((s) => s.toString() !== studentId);
  this.totalStudents = this.students.length;
  return this.save();
};

// Instance method: Add announcement
classSchema.methods.addAnnouncement = async function (announcementData) {
  this.announcements.push({
    ...announcementData,
    postedAt: new Date(),
  });
  return this.save();
};

// Instance method: Get subject by name
classSchema.methods.getSubject = function (subjectName) {
  return this.subjects.find((s) => s.subjectName === subjectName);
};

// Static method: Find active classes for academic year
classSchema.statics.findActiveClasses = async function (academicYear) {
  return this.find({
    academicYear,
    isActive: true,
    status: 'ongoing',
  }).populate('students', 'firstName lastName email');
};

// Static method: Find by class number and section
classSchema.statics.findByClassAndSection = async function (classNumber, section, academicYear) {
  return this.findOne({
    classNumber,
    section,
    academicYear,
  });
};

const Class = mongoose.model('Class', classSchema);

module.exports = Class;
