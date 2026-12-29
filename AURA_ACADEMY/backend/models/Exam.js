const mongoose = require('mongoose');

const examSchema = new mongoose.Schema(
  {
    // Basic Information
    title: {
      type: String,
      required: [true, 'Exam title is required'],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      default: '',
    },
    examCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      // Format: "EXAM-2024-001"
    },

    // Class & Subject
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: [true, 'Class is required'],
      index: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      index: true,
    },
    chapter: {
      type: String,
      default: 'Full Syllabus',
    },

    // Exam Type
    examType: {
      type: String,
      enum: ['UNIT_TEST', 'HALF_YEARLY', 'ANNUAL', 'PRACTICE', 'MOCK', 'QUIZ'],
      required: true,
      index: true,
    },

    // Duration & Timing
    duration: {
      type: Number,
      required: [true, 'Duration is required'],
      min: parseInt(process.env.EXAM_MIN_DURATION || 5),
      max: parseInt(process.env.EXAM_MAX_DURATION || 480),
      // In minutes
    },
    scheduledStartTime: {
      type: Date,
      required: true,
      index: true,
    },
    scheduledEndTime: {
      type: Date,
      required: true,
    },

    // Marks Configuration
    totalMarks: {
      type: Number,
      required: [true, 'Total marks is required'],
      min: 1,
    },
    passingMarks: {
      type: Number,
      default: function () {
        return this.totalMarks * 0.4; // 40% of total marks
      },
    },
    negativeMarking: {
      enabled: {
        type: Boolean,
        default: false,
      },
      marksPerWrongAnswer: {
        type: Number,
        default: 0.25,
      },
    },

    // Question Configuration
    questions: [
      {
        _id: false,
        questionId: mongoose.Schema.Types.ObjectId,
        questionNumber: Number,
        question: {
          type: String,
          required: true,
        },
        questionType: {
          type: String,
          enum: ['MCQ', 'SHORT_ANSWER', 'LONG_ANSWER', 'TRUE_FALSE', 'MATCHING', 'FILL_BLANK'],
          default: 'MCQ',
        },
        difficulty: {
          type: String,
          enum: ['easy', 'medium', 'hard'],
          default: 'medium',
        },
        marks: {
          type: Number,
          required: true,
          default: 1,
        },

        // For MCQ
        options: {
          A: String,
          B: String,
          C: String,
          D: String,
          E: String,
        },
        correctAnswer: String, // "A", "B", "C", "D"
        explanation: String,

        // For True/False
        correctChoice: String, // "true" or "false"

        // For Short/Long Answer
        expectedAnswer: String,
        keyPoints: [String],

        // For Matching
        matchingPairs: [
          {
            from: String,
            to: String,
          },
        ],

        // Metadata
        source: String, // "gemini", "manual", "bank"
        createdAt: { type: Date, default: Date.now },
      },
    ],

    // MCQ and Short Answer Question Counts
    mcqCount: {
      type: Number,
      default: 0,
    },
    shortAnswerCount: {
      type: Number,
      default: 0,
    },
    longAnswerCount: {
      type: Number,
      default: 0,
    },

    // Instructions & Guidelines
    instructions: [
      {
        instruction: String,
        priority: {
          type: String,
          enum: ['low', 'medium', 'high'],
        },
      },
    ],

    // Anti-Cheating Settings
    antiCheatSettings: {
      enableTabSwitchDetection: {
        type: Boolean,
        default: true,
      },
      enableContextMenuDisable: {
        type: Boolean,
        default: true,
      },
      enableCopyPasteBlock: {
        type: Boolean,
        default: true,
      },
      enableFullScreen: {
        type: Boolean,
        default: true,
      },
      maxTabSwitches: {
        type: Number,
        default: 3,
      },
      flagOnTabSwitch: {
        type: Boolean,
        default: true,
      },
    },

    // Visibility & Access
    visibility: {
      type: String,
      enum: ['private', 'class', 'public'],
      default: 'class',
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    accessibleTo: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    // Results Settings
    showResultsImmediately: {
      type: Boolean,
      default: false,
    },
    showAnswersAfterExam: {
      type: Boolean,
      default: true,
    },
    showDetailedAnalysis: {
      type: Boolean,
      default: true,
    },

    // Shuffle Options
    shuffleQuestions: {
      type: Boolean,
      default: true,
    },
    shuffleOptions: {
      type: Boolean,
      default: true,
    },

    // Creator Information
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator is required'],
      index: true,
    },

    // AI Generation Info
    aiGenerated: {
      type: Boolean,
      default: false,
    },
    aiGenerationData: {
      source: String, // "gemini", "chatgpt", etc.
      prompt: String,
      generatedAt: Date,
      modelUsed: String,
    },

    // Statistics
    totalAttempts: {
      type: Number,
      default: 0,
    },
    averageScore: {
      type: Number,
      default: 0,
    },
    highestScore: {
      type: Number,
      default: 0,
    },
    lowestScore: {
      type: Number,
      default: 0,
    },

    // Status
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'ongoing', 'completed', 'cancelled', 'archived'],
      default: 'draft',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Metadata
    tags: [String],
    category: String,
    curriculum: String, // "CBSE", "ICSE", "STATE", "INTERNATIONAL"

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
  },
  {
    timestamps: true,
    collection: 'exams',
  }
);

// Indexes
examSchema.index({ class: 1, subject: 1, examType: 1 });
examSchema.index({ createdBy: 1, isPublished: 1 });
examSchema.index({ scheduledStartTime: 1, status: 1 });
examSchema.index({ tags: 1 });

// Pre-save hook
examSchema.pre('save', async function (next) {
  // Auto-generate exam code if not provided
  if (!this.examCode) {
    const timestamp = Date.now().toString().slice(-6);
    this.examCode = `EXAM-${new Date().getFullYear()}-${timestamp}`;
  }

  // Update question counts
  this.mcqCount = this.questions.filter((q) => q.questionType === 'MCQ').length;
  this.shortAnswerCount = this.questions.filter(
    (q) => q.questionType === 'SHORT_ANSWER'
  ).length;
  this.longAnswerCount = this.questions.filter((q) => q.questionType === 'LONG_ANSWER').length;

  // Recalculate total marks
  this.totalMarks = this.questions.reduce((sum, q) => sum + (q.marks || 0), 0);

  // Update status based on current time
  const now = new Date();
  if (now < this.scheduledStartTime) {
    this.status = 'scheduled';
  } else if (now >= this.scheduledStartTime && now <= this.scheduledEndTime) {
    this.status = 'ongoing';
  } else if (now > this.scheduledEndTime && this.status !== 'cancelled') {
    this.status = 'completed';
  }

  this.updatedAt = new Date();
  next();
});

// Instance method: Add question
examSchema.methods.addQuestion = async function (questionData) {
  const questionNumber = this.questions.length + 1;
  this.questions.push({
    ...questionData,
    questionNumber,
    createdAt: new Date(),
  });
  return this.save();
};

// Instance method: Remove question
examSchema.methods.removeQuestion = async function (questionIndex) {
  if (questionIndex < 0 || questionIndex >= this.questions.length) {
    throw new Error('Invalid question index');
  }
  this.questions.splice(questionIndex, 1);
  // Renumber questions
  this.questions.forEach((q, idx) => {
    q.questionNumber = idx + 1;
  });
  return this.save();
};

// Instance method: Get exam summary
examSchema.methods.getExamSummary = function () {
  return {
    title: this.title,
    examCode: this.examCode,
    subject: this.subject,
    chapter: this.chapter,
    totalQuestions: this.questions.length,
    totalMarks: this.totalMarks,
    duration: this.duration,
    mcqCount: this.mcqCount,
    shortAnswerCount: this.shortAnswerCount,
    status: this.status,
    scheduledStartTime: this.scheduledStartTime,
    scheduledEndTime: this.scheduledEndTime,
  };
};

// Instance method: Shuffle question order
examSchema.methods.shuffleQuestionOrder = function () {
  if (!this.shuffleQuestions) return this.questions;

  const shuffled = [...this.questions].sort(() => Math.random() - 0.5);

  if (this.shuffleOptions) {
    shuffled.forEach((q) => {
      if (q.options) {
        const optionKeys = Object.keys(q.options);
        const shuffledOptions = {};
        const shuffledKeys = optionKeys.sort(() => Math.random() - 0.5);

        const optionToKeyMap = {};
        shuffledKeys.forEach((newKey, idx) => {
          optionToKeyMap[optionKeys[idx]] = newKey;
          shuffledOptions[newKey] = q.options[optionKeys[idx]];
        });

        // Update correct answer
        if (q.correctAnswer) {
          q.correctAnswer = optionToKeyMap[q.correctAnswer];
        }

        q.options = shuffledOptions;
      }
    });
  }

  return shuffled;
};

// Instance method: Publish exam
examSchema.methods.publishExam = async function () {
  if (this.questions.length === 0) {
    throw new Error('Cannot publish exam without questions');
  }
  this.isPublished = true;
  return this.save();
};

// Static method: Find active exams
examSchema.statics.findActiveExams = async function (classId) {
  const now = new Date();
  return this.find({
    class: classId,
    isPublished: true,
    scheduledStartTime: { $lte: now },
    scheduledEndTime: { $gte: now },
  });
};

// Static method: Find exams by status
examSchema.statics.findByStatus = async function (status, classId) {
  return this.find({ class: classId, status }).sort({ scheduledStartTime: -1 });
};

const Exam = mongoose.model('Exam', examSchema);

module.exports = Exam;
