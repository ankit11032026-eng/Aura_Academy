const mongoose = require('mongoose');

const liveClassSchema = new mongoose.Schema(
  {
    // Basic Information
    classSessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      // Format: "CLASS-2024-001-20240115-0900"
    },
    title: {
      type: String,
      required: [true, 'Class title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },

    // Class Reference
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
    topic: {
      type: String,
      default: '',
    },
    chapter: {
      type: String,
      default: '',
    },

    // Teacher Information
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Teacher ID is required'],
      index: true,
    },
    teacherName: String,

    // Jitsi Meeting Configuration
    jitsiRoomId: {
      type: String,
      required: true,
      unique: true,
    },
    jitsiDomain: {
      type: String,
      default: process.env.JITSI_DOMAIN || 'meet.jit.si',
    },
    jitsiRoom: String, // Full URL
    recordingEnabled: {
      type: Boolean,
      default: true,
    },
    recordingUrl: String,
    recordingId: String,

    // Timing
    scheduledStartTime: {
      type: Date,
      required: [true, 'Start time is required'],
      index: true,
    },
    scheduledEndTime: {
      type: Date,
      required: [true, 'End time is required'],
    },
    actualStartTime: Date,
    actualEndTime: Date,
    duration: {
      type: Number,
      default: 60, // In minutes
    },

    // Attendance
    attendees: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          index: true,
        },
        userName: String,
        email: String,
        joinedAt: Date,
        leftAt: Date,
        attendanceMarked: {
          type: Boolean,
          default: false,
        },
        attendanceStatus: {
          type: String,
          enum: ['present', 'absent', 'late', 'exempted'],
          default: 'absent',
        },
        participationLevel: {
          type: String,
          enum: ['active', 'passive', 'minimal', 'inactive'],
          default: 'minimal',
        },
        questionsAsked: { type: Number, default: 0 },
        handsRaised: { type: Number, default: 0 },
      },
    ],
    totalAttendees: {
      type: Number,
      default: 0,
    },

    // Whiteboard Data
    whiteboardEnabled: {
      type: Boolean,
      default: true,
    },
    whiteboardData: [
      {
        timestamp: Date,
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        drawingData: String, // JSON stringified drawing
        action: {
          type: String,
          enum: ['draw', 'erase', 'clear', 'text', 'shape'],
        },
      },
    ],
    whiteboardSnapshots: [
      {
        snapshotUrl: String,
        timestamp: { type: Date, default: Date.now },
        description: String,
      },
    ],

    // Screen Sharing
    screenShareActive: {
      type: Boolean,
      default: false,
    },
    screenShareBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    screenShareStartTime: Date,
    screenShareHistory: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        startTime: Date,
        endTime: Date,
        recordingUrl: String,
      },
    ],

    // Hand Raise & Interactions
    handRaises: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        raisedAt: Date,
        answeredAt: Date,
        answeredBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      },
    ],

    // Chat History
    chatEnabled: {
      type: Boolean,
      default: true,
    },
    chatMessages: [
      {
        _id: false,
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        userName: String,
        message: String,
        timestamp: { type: Date, default: Date.now },
        isTeacher: Boolean,
        attachmentUrl: String,
      },
    ],

    // Poll/Quiz During Class
    livePoll: {
      pollId: mongoose.Schema.Types.ObjectId,
      question: String,
      options: [String],
      startedAt: Date,
      endedAt: Date,
      responses: [
        {
          userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
          },
          selectedOption: String,
          submittedAt: Date,
        },
      ],
    },

    // Class Resources
    resources: [
      {
        resourceName: String,
        resourceUrl: String,
        resourceType: {
          type: String,
          enum: ['pdf', 'image', 'video', 'link', 'document'],
        },
        sharedAt: Date,
        sharedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      },
    ],

    // Homework/Assignments Given
    assignmentGiven: [
      {
        assignmentId: mongoose.Schema.Types.ObjectId,
        title: String,
        description: String,
        dueDate: Date,
        givenAt: Date,
      },
    ],

    // Status
    status: {
      type: String,
      enum: ['scheduled', 'started', 'ongoing', 'ended', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    isCancelled: {
      type: Boolean,
      default: false,
    },
    cancellationReason: String,
    cancelledAt: Date,

    // Class Settings
    settings: {
      muteAllOnStart: {
        type: Boolean,
        default: false,
      },
      allowStudentScreenShare: {
        type: Boolean,
        default: true,
      },
      allowChat: {
        type: Boolean,
        default: true,
      },
      chatVisibility: {
        type: String,
        enum: ['everyone', 'teachers_only', 'disabled'],
        default: 'everyone',
      },
      allowHandRaise: {
        type: Boolean,
        default: true,
      },
      requireStudentVideo: {
        type: Boolean,
        default: false,
      },
      recordingConsent: {
        type: Boolean,
        default: true,
      },
    },

    // Meeting Notes
    classNotes: {
      notesText: String,
      createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
      createdAt: Date,
    },

    // Quality Metrics
    qualityMetrics: {
      averageLatency: Number, // In ms
      audioQuality: String,
      videoQuality: String,
      packetLoss: Number, // Percentage
      bandwidth: String,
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
  },
  {
    timestamps: true,
    collection: 'liveClasses',
  }
);

// Indexes
liveClassSchema.index({ class: 1, scheduledStartTime: 1 });
liveClassSchema.index({ teacherId: 1, status: 1 });
liveClassSchema.index({ 'attendees.userId': 1 });
liveClassSchema.index({ status: 1, actualStartTime: -1 });

// Pre-save hook
liveClassSchema.pre('save', function (next) {
  this.totalAttendees = this.attendees.length;
  this.updatedAt = new Date();
  next();
});

// Virtual: Get attendance percentage
liveClassSchema.virtual('attendancePercentage').get(function () {
  if (this.totalAttendees === 0) return 0;
  const presentCount = this.attendees.filter((a) => a.attendanceStatus === 'present').length;
  return ((presentCount / this.totalAttendees) * 100).toFixed(2);
});

// Instance method: Start class
liveClassSchema.methods.startClass = async function () {
  this.status = 'started';
  this.actualStartTime = new Date();
  return this.save();
};

// Instance method: End class
liveClassSchema.methods.endClass = async function () {
  this.status = 'ended';
  this.actualEndTime = new Date();
  return this.save();
};

// Instance method: Mark attendance
liveClassSchema.methods.markAttendance = async function (userId, status = 'present') {
  const attendee = this.attendees.find((a) => a.userId.toString() === userId.toString());

  if (!attendee) {
    throw new Error('User is not in the attendees list');
  }

  attendee.attendanceStatus = status;
  attendee.attendanceMarked = true;

  return this.save();
};

// Instance method: Add message
liveClassSchema.methods.addMessage = async function (messageData) {
  this.chatMessages.push({
    ...messageData,
    timestamp: new Date(),
  });
  return this.save();
};

// Instance method: Add whiteboard data
liveClassSchema.methods.addWhiteboardData = async function (drawingData) {
  this.whiteboardData.push({
    ...drawingData,
    timestamp: new Date(),
  });
  return this.save();
};

// Instance method: Raise hand
liveClassSchema.methods.raiseHand = async function (userId) {
  const existing = this.handRaises.find((h) => h.userId.toString() === userId.toString() && !h.answeredAt);

  if (existing) {
    throw new Error('User has already raised hand');
  }

  this.handRaises.push({
    userId,
    raisedAt: new Date(),
  });

  return this.save();
};

// Instance method: Answer hand raise
liveClassSchema.methods.answerHandRaise = async function (handRaiseIndex, teacherId) {
  if (!this.handRaises[handRaiseIndex]) {
    throw new Error('Invalid hand raise index');
  }

  this.handRaises[handRaiseIndex].answeredAt = new Date();
  this.handRaises[handRaiseIndex].answeredBy = teacherId;

  return this.save();
};

// Instance method: Get attendance summary
liveClassSchema.methods.getAttendanceSummary = function () {
  const presentCount = this.attendees.filter((a) => a.attendanceStatus === 'present').length;
  const absentCount = this.attendees.filter((a) => a.attendanceStatus === 'absent').length;
  const lateCount = this.attendees.filter((a) => a.attendanceStatus === 'late').length;

  return {
    totalAttendees: this.totalAttendees,
    present: presentCount,
    absent: absentCount,
    late: lateCount,
    percentage: this.attendancePercentage,
  };
};

// Instance method: Get class summary
liveClassSchema.methods.getClassSummary = function () {
  return {
    _id: this._id,
    title: this.title,
    subject: this.subject,
    teacher: this.teacherName,
    startTime: this.scheduledStartTime,
    endTime: this.scheduledEndTime,
    status: this.status,
    totalAttendees: this.totalAttendees,
    recordingUrl: this.recordingUrl,
    messagesCount: this.chatMessages.length,
  };
};

// Static method: Find ongoing classes
liveClassSchema.statics.findOngoingClasses = async function (classId) {
  return this.find({
    class: classId,
    status: { $in: ['scheduled', 'started', 'ongoing'] },
  }).sort({ scheduledStartTime: 1 });
};

const LiveClass = mongoose.model('LiveClass', liveClassSchema);

module.exports = LiveClass;
