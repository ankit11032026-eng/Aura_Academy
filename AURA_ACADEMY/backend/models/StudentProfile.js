const mongoose = require('mongoose');

const studentProfileSchema = new mongoose.Schema(
  {
    // Reference to User
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      unique: true,
      index: true,
    },

    // Academic Information
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      unique: true,
      index: true,
    },
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: [true, 'Class is required'],
      index: true,
    },
    section: {
      type: String,
      enum: ['A', 'B', 'C', 'D', 'E', 'F'],
      default: 'A',
    },
    academicYear: {
      type: String,
      required: true, // Format: "2024-2025"
      index: true,
    },

    // Subject Enrollment
    subjects: [
      {
        subjectId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Subject',
        },
        subjectName: String,
        teacherId: mongoose.Schema.Types.ObjectId,
        status: {
          type: String,
          enum: ['active', 'completed', 'dropped'],
          default: 'active',
        },
      },
    ],

    // Parent Information (for linking)
    parentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    primaryParentEmail: {
      type: String,
      lowercase: true,
    },
    secondaryParentEmail: {
      type: String,
      lowercase: true,
    },

    // Personal Information
    dateOfBirth: {
      type: Date,
      required: true,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer_not_to_say'],
    },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    },

    // Contact Information
    phoneNumber: String,
    addressLine1: String,
    addressLine2: String,
    city: String,
    state: String,
    postalCode: String,
    country: {
      type: String,
      default: 'India',
    },

    // Emergency Contact
    emergencyContactName: String,
    emergencyContactPhone: String,
    emergencyContactRelation: String,

    // Medical Information
    allergies: String,
    medicalConditions: String,
    medications: String,

    // Academic Performance
    totalAttendance: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    presentDays: {
      type: Number,
      default: 0,
    },
    absentDays: {
      type: Number,
      default: 0,
    },
    leaves: {
      type: Number,
      default: 0,
    },

    // Grade Information
    currentCGPA: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    previousCGPA: {
      type: Number,
      default: 0,
    },
    grades: [
      {
        subject: String,
        examName: String,
        marks: Number,
        totalMarks: Number,
        percentage: Number,
        grade: String, // A, B, C, D, F
        academicYear: String,
        date: Date,
      },
    ],

    // Exam Participation
    examParticipation: [
      {
        examId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Exam',
        },
        examName: String,
        participationStatus: {
          type: String,
          enum: ['participated', 'absent', 'exempted'],
          default: 'participated',
        },
        marksObtained: Number,
        totalMarks: Number,
        submittedAt: Date,
      },
    ],

    // Activity & Achievements
    achievements: [
      {
        title: String,
        description: String,
        achievementType: {
          type: String,
          enum: ['academic', 'sports', 'cultural', 'behavior', 'attendance'],
        },
        awardedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        awardedAt: { type: Date, default: Date.now },
      },
    ],

    // Behavioral Records
    behavioralNotes: [
      {
        note: String,
        postedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        noteType: {
          type: String,
          enum: ['positive', 'warning', 'incident'],
        },
        createdAt: { type: Date, default: Date.now },
      },
    ],

    // Status & Verification
    status: {
      type: String,
      enum: ['active', 'inactive', 'graduated', 'transferred', 'suspended'],
      default: 'active',
      index: true,
    },
    enrollmentDate: {
      type: Date,
      default: Date.now,
    },
    graduationDate: Date,

    // Document Storage
    documents: [
      {
        documentType: {
          type: String,
          enum: ['aadhar', 'passport', 'birthCertificate', 'transferCertificate'],
        },
        documentUrl: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],

    // Fee Payment Status
    feePaid: {
      type: Boolean,
      default: false,
    },
    outstandingFees: {
      type: Number,
      default: 0,
    },

    // Metadata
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
    collection: 'studentProfiles',
  }
);

// Indexes
studentProfileSchema.index({ rollNumber: 1, academicYear: 1 });
studentProfileSchema.index({ class: 1, academicYear: 1 });
studentProfileSchema.index({ status: 1, academicYear: 1 });
studentProfileSchema.index({ createdAt: -1 });

// Pre-save hook: Update updatedAt
studentProfileSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

// Instance method: Get academic summary
studentProfileSchema.methods.getAcademicSummary = function () {
  const latestGrades = this.grades.slice(-5); // Last 5 grades
  const avgPercentage =
    latestGrades.reduce((sum, g) => sum + (g.percentage || 0), 0) / latestGrades.length || 0;

  return {
    currentCGPA: this.currentCGPA,
    averagePercentage: avgPercentage.toFixed(2),
    totalAttendance: this.totalAttendance,
    gradesCount: this.grades.length,
  };
};

// Instance method: Get attendance percentage
studentProfileSchema.methods.getAttendancePercentage = function () {
  const totalDays = this.presentDays + this.absentDays;
  if (totalDays === 0) return 0;
  return ((this.presentDays / totalDays) * 100).toFixed(2);
};

// Instance method: Add achievement
studentProfileSchema.methods.addAchievement = async function (achievementData) {
  this.achievements.push({
    ...achievementData,
    awardedAt: new Date(),
  });
  return this.save();
};

// Instance method: Add behavioral note
studentProfileSchema.methods.addBehavioralNote = async function (noteData) {
  this.behavioralNotes.push({
    ...noteData,
    createdAt: new Date(),
  });
  return this.save();
};

// Instance method: Update attendance
studentProfileSchema.methods.updateAttendance = async function (present) {
  if (present) {
    this.presentDays += 1;
  } else {
    this.absentDays += 1;
  }
  const total = this.presentDays + this.absentDays;
  this.totalAttendance = ((this.presentDays / total) * 100).toFixed(2);
  return this.save();
};

// Instance method: Update grades
studentProfileSchema.methods.addGrade = async function (gradeData) {
  this.grades.push(gradeData);
  // Update CGPA if needed
  if (gradeData.marks && gradeData.totalMarks) {
    const percentage = (gradeData.marks / gradeData.totalMarks) * 100;
    this.previousCGPA = this.currentCGPA;
    this.currentCGPA = (this.currentCGPA + percentage) / 2; // Simplified calculation
  }
  return this.save();
};

// Static method: Find student by roll number
studentProfileSchema.statics.findByRollNumber = async function (rollNumber, academicYear) {
  return this.findOne({ rollNumber, academicYear }).populate('userId').populate('class');
};

const StudentProfile = mongoose.model('StudentProfile', studentProfileSchema);

module.exports = StudentProfile;
