const mongoose = require('mongoose');

const examSubmissionSchema = new mongoose.Schema(
  {
    // Reference to exam and student
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: [true, 'Exam ID is required'],
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student ID is required'],
      index: true,
    },
    studentName: String,
    rollNumber: String,
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
    },

    // Submission Status
    status: {
      type: String,
      enum: ['started', 'submitted', 'graded', 'flagged'],
      default: 'started',
      index: true,
    },

    // Timing Information
    startedAt: {
      type: Date,
      default: Date.now,
    },
    submittedAt: Date,
    timeSpent: Number, // In seconds
    isLateSubmission: {
      type: Boolean,
      default: false,
    },

    // Student Responses
    answers: [
      {
        questionNumber: Number,
        questionId: mongoose.Schema.Types.ObjectId,
        question: String,
        questionType: String,
        marks: Number,

        // MCQ Answer
        selectedOption: String, // "A", "B", "C", "D"
        isCorrect: Boolean,
        correctOption: String,

        // Short/Long Answer
        studentAnswer: String,
        marksObtained: Number,
        markedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        markerRemarks: String,
        markedAt: Date,

        // Metadata
        answeredAt: Date,
        isSkipped: Boolean,
        isFlagged: Boolean,
        flagReason: String,
      },
    ],

    // Score Information
    totalMarks: Number,
    marksObtained: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    grade: String, // "A", "B", "C", "D", "F"
    result: {
      type: String,
      enum: ['pass', 'fail', 'pending'],
      default: 'pending',
    },

    // Question-wise Analysis
    correctAnswers: {
      type: Number,
      default: 0,
    },
    wrongAnswers: {
      type: Number,
      default: 0,
    },
    skippedQuestions: {
      type: Number,
      default: 0,
    },
    partiallyCorrect: {
      type: Number,
      default: 0,
    },

    // Detailed Analysis
    performanceAnalysis: {
      easyQuestionsCorrect: { type: Number, default: 0 },
      easyQuestionsTotal: { type: Number, default: 0 },
      mediumQuestionsCorrect: { type: Number, default: 0 },
      mediumQuestionsTotal: { type: Number, default: 0 },
      hardQuestionsCorrect: { type: Number, default: 0 },
      hardQuestionsTotal: { type: Number, default: 0 },
      subjectWiseAnalysis: [
        {
          subject: String,
          correct: Number,
          total: Number,
          percentage: Number,
        },
      ],
    },

    // Anti-Cheating Flags
    flaggedForCheating: {
      type: Boolean,
      default: false,
      index: true,
    },
    cheatingFlags: [
      {
        flagType: String, // "tabSwitch", "copyPaste", "screenshot", "unusual_timing"
        flagCount: Number,
        severity: {
          type: String,
          enum: ['low', 'medium', 'high'],
        },
        timestamp: Date,
        details: String,
      },
    ],
    suspiciousActivity: String,

    // Grading Information
    gradedAt: Date,
    gradedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    gradingNotes: String,
    isReviewRequired: {
      type: Boolean,
      default: false,
    },
    reviewedAt: Date,
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewNotes: String,

    // Device & Environment Info (for security)
    deviceInfo: {
      userAgent: String,
      ipAddress: String,
      browser: String,
      os: String,
    },
    environmentInfo: {
      screenResolution: String,
      windowSize: String,
      timezone: String,
    },

    // Re-attempt Information
    isReattempt: {
      type: Boolean,
      default: false,
    },
    previousSubmissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamSubmission',
    },
    reattemptNumber: {
      type: Number,
      default: 1,
    },

    // Feedback
    studentFeedback: {
      difficulty: {
        type: String,
        enum: ['too_easy', 'easy', 'moderate', 'hard', 'too_hard'],
      },
      clarity: {
        type: String,
        enum: ['very_clear', 'clear', 'neutral', 'unclear', 'very_unclear'],
      },
      comments: String,
      submittedAt: Date,
    },

    // Certificates & Rewards (if applicable)
    certificateGenerated: {
      type: Boolean,
      default: false,
    },
    certificateUrl: String,
    badges: [
      {
        badgeName: String,
        badgeUrl: String,
        earnedAt: Date,
      },
    ],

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
  },
  {
    timestamps: true,
    collection: 'examSubmissions',
  }
);

// Indexes
examSubmissionSchema.index({ examId: 1, studentId: 1 });
examSubmissionSchema.index({ examId: 1, status: 1 });
examSubmissionSchema.index({ studentId: 1, createdAt: -1 });
examSubmissionSchema.index({ flaggedForCheating: 1 });
examSubmissionSchema.index({ result: 1 });

// Pre-save hook
examSubmissionSchema.pre('save', async function (next) {
  // Calculate score if answers are present
  if (this.answers.length > 0 && this.status === 'submitted') {
    this.timeSpent = Math.round((this.submittedAt - this.startedAt) / 1000); // In seconds

    // Recalculate marks (for MCQ)
    this.marksObtained = this.answers.reduce((total, answer) => {
      if (answer.isCorrect) {
        return total + (answer.marks || 0);
      }
      return total;
    }, 0);

    // Calculate percentage and grade
    if (this.totalMarks > 0) {
      this.percentage = (this.marksObtained / this.totalMarks) * 100;
      this.percentage = Math.round(this.percentage * 100) / 100;

      // Assign grade (can be customized)
      if (this.percentage >= 90) {
        this.grade = 'A';
      } else if (this.percentage >= 75) {
        this.grade = 'B';
      } else if (this.percentage >= 60) {
        this.grade = 'C';
      } else if (this.percentage >= 40) {
        this.grade = 'D';
      } else {
        this.grade = 'F';
      }

      // Set result
      const passingMarks = (this.totalMarks * 0.4);
      this.result = this.marksObtained >= passingMarks ? 'pass' : 'fail';
    }

    // Count answer statistics
    this.correctAnswers = this.answers.filter((a) => a.isCorrect).length;
    this.wrongAnswers = this.answers.filter((a) => !a.isCorrect && !a.isSkipped).length;
    this.skippedQuestions = this.answers.filter((a) => a.isSkipped).length;
  }

  this.updatedAt = new Date();
  next();
});

// Instance method: Mark answer
examSubmissionSchema.methods.markAnswer = async function (questionIndex, answerData) {
  if (!this.answers[questionIndex]) {
    throw new Error('Invalid question index');
  }

  this.answers[questionIndex] = {
    ...this.answers[questionIndex],
    ...answerData,
    answeredAt: new Date(),
  };

  return this.save();
};

// Instance method: Flag question
examSubmissionSchema.methods.flagQuestion = async function (questionIndex, reason) {
  if (!this.answers[questionIndex]) {
    throw new Error('Invalid question index');
  }

  this.answers[questionIndex].isFlagged = true;
  this.answers[questionIndex].flagReason = reason;

  return this.save();
};

// Instance method: Add cheating flag
examSubmissionSchema.methods.addCheatingFlag = async function (flagData) {
  this.cheatingFlags.push({
    ...flagData,
    timestamp: new Date(),
  });

  // Auto-flag if suspicious activity count exceeds threshold
  if (this.cheatingFlags.length >= 3) {
    this.flaggedForCheating = true;
  }

  return this.save();
};

// Instance method: Get performance summary
examSubmissionSchema.methods.getPerformanceSummary = function () {
  return {
    marksObtained: this.marksObtained,
    totalMarks: this.totalMarks,
    percentage: this.percentage,
    grade: this.grade,
    result: this.result,
    timeSpent: this.timeSpent,
    correctAnswers: this.correctAnswers,
    wrongAnswers: this.wrongAnswers,
    skippedQuestions: this.skippedQuestions,
    status: this.status,
  };
};

// Instance method: Generate certificate
examSubmissionSchema.methods.generateCertificate = async function () {
  if (this.result !== 'pass') {
    throw new Error('Certificate can only be generated for passing submissions');
  }

  // This would typically integrate with a PDF generation service
  this.certificateGenerated = true;
  // this.certificateUrl would be set by the controller
  return this.save();
};

// Instance method: Submit exam
examSubmissionSchema.methods.submitExam = async function () {
  this.status = 'submitted';
  this.submittedAt = new Date();
  return this.save();
};

// Static method: Get exam statistics
examSubmissionSchema.statics.getExamStatistics = async function (examId) {
  const stats = await this.aggregate([
    { $match: { examId: mongoose.Types.ObjectId(examId), status: 'submitted' } },
    {
      $group: {
        _id: '$examId',
        totalAttempts: { $sum: 1 },
        averageScore: { $avg: '$marksObtained' },
        highestScore: { $max: '$marksObtained' },
        lowestScore: { $min: '$marksObtained' },
        passCount: {
          $sum: { $cond: [{ $eq: ['$result', 'pass'] }, 1, 0] },
        },
        failCount: {
          $sum: { $cond: [{ $eq: ['$result', 'fail'] }, 1, 0] },
        },
        averageTime: { $avg: '$timeSpent' },
      },
    },
  ]);

  return stats[0] || {};
};

// Static method: Find cheating suspects
examSubmissionSchema.statics.findCheatingCases = async function (examId) {
  return this.find({
    examId,
    flaggedForCheating: true,
  }).populate('studentId', 'firstName lastName email');
};

const ExamSubmission = mongoose.model('ExamSubmission', examSubmissionSchema);

module.exports = ExamSubmission;
