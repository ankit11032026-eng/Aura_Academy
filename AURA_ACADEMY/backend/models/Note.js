const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    // Basic Information
    title: {
      type: String,
      required: [true, 'Note title is required'],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      default: '',
    },
    noteCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      // Format: "NOTE-2024-001"
    },

    // Academic Structure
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
      default: '',
    },
    topic: {
      type: String,
      default: '',
    },

    // Curriculum Info
    curriculum: {
      type: String,
      enum: ['CBSE', 'ICSE', 'STATE', 'INTERNATIONAL', 'OTHER'],
      default: 'CBSE',
    },

    // File Information
    fileType: {
      type: String,
      enum: ['PDF', 'PPTX', 'DOCX', 'IMAGE', 'VIDEO', 'MIXED'],
      required: true,
    },
    fileSize: Number, // In bytes
    fileName: String,
    fileUrl: {
      type: String,
      required: [true, 'File URL is required'],
    },
    fileKey: String, // S3 object key for deletion
    duration: Number, // For video notes, in seconds
    pageCount: Number, // For PDF notes
    thumbnailUrl: String, // Thumbnail/preview image

    // Multiple Files (for split PDFs or collections)
    attachments: [
      {
        fileName: String,
        fileUrl: String,
        fileKey: String,
        fileType: String,
        fileSize: Number,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],

    // Content Metadata
    keywords: [String],
    tags: [String],
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },

    // Creator Information
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Uploader information is required'],
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    // View & Download Settings
    isPublic: {
      type: Boolean,
      default: false,
    },
    visibility: {
      type: String,
      enum: ['private', 'class', 'school', 'public'],
      default: 'class',
    },
    accessibleTo: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        accessType: {
          type: String,
          enum: ['view', 'download', 'edit'],
          default: 'view',
        },
        grantedAt: { type: Date, default: Date.now },
      },
    ],

    // Download & View Restrictions
    restrictions: {
      allowDownload: {
        type: Boolean,
        default: true,
      },
      allowScreenshot: {
        type: Boolean,
        default: false,
      },
      allowPrint: {
        type: Boolean,
        default: false,
      },
      allowCopyPaste: {
        type: Boolean,
        default: false,
      },
      expiryDate: Date,
      maxDownloads: Number,
    },

    // Usage Statistics
    viewCount: {
      type: Number,
      default: 0,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
    viewedBy: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        viewedAt: { type: Date, default: Date.now },
      },
    ],
    downloadedBy: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        downloadedAt: { type: Date, default: Date.now },
      },
    ],

    // Ratings & Feedback
    ratings: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        rating: {
          type: Number,
          min: 1,
          max: 5,
        },
        review: String,
        ratedAt: { type: Date, default: Date.now },
      },
    ],
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },

    // Content Analysis
    aiSummary: String, // AI-generated summary
    aiKeyPoints: [String], // AI-extracted key points
    hasAnswerKey: {
      type: Boolean,
      default: false,
    },
    answerKeyUrl: String,

    // Revision History
    versions: [
      {
        versionNumber: Number,
        fileUrl: String,
        uploadedAt: Date,
        changes: String,
        uploadedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      },
    ],
    currentVersion: {
      type: Number,
      default: 1,
    },

    // Status & Publishing
    status: {
      type: String,
      enum: ['draft', 'published', 'archived', 'deleted'],
      default: 'draft',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    publishedAt: Date,
    archivedAt: Date,
    deletedAt: Date,

    // SEO & Discovery
    slug: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
    },
    metaDescription: String,
    metaKeywords: [String],

    // Sharing
    shareToken: String,
    shareExpiryDate: Date,
    sharedWith: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        sharedAt: { type: Date, default: Date.now },
        permissions: {
          type: String,
          enum: ['view', 'download', 'edit', 'share'],
          default: 'view',
        },
      },
    ],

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
    collection: 'notes',
  }
);

// Indexes
noteSchema.index({ class: 1, subject: 1, chapter: 1 });
noteSchema.index({ uploadedBy: 1, status: 1 });
noteSchema.index({ tags: 1 });
noteSchema.index({ curriculum: 1, subject: 1 });
noteSchema.index({ slug: 1 });

// Pre-save hook
noteSchema.pre('save', async function (next) {
  // Auto-generate note code
  if (!this.noteCode) {
    const timestamp = Date.now().toString().slice(-6);
    this.noteCode = `NOTE-${new Date().getFullYear()}-${timestamp}`;
  }

  // Generate slug
  if (!this.slug && this.title) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  // Calculate average rating
  if (this.ratings.length > 0) {
    const sum = this.ratings.reduce((acc, r) => acc + r.rating, 0);
    this.averageRating = (sum / this.ratings.length).toFixed(1);
    this.totalReviews = this.ratings.length;
  }

  this.updatedAt = new Date();
  next();
});

// Instance method: Increment view count
noteSchema.methods.incrementViewCount = async function (userId) {
  this.viewCount += 1;
  this.viewedBy.push({
    userId,
    viewedAt: new Date(),
  });
  return this.save();
};

// Instance method: Increment download count
noteSchema.methods.incrementDownloadCount = async function (userId) {
  this.downloadCount += 1;
  this.downloadedBy.push({
    userId,
    downloadedAt: new Date(),
  });

  // Check max downloads restriction
  if (this.restrictions.maxDownloads && this.downloadCount >= this.restrictions.maxDownloads) {
    throw new Error('Maximum download limit reached for this resource');
  }

  return this.save();
};

// Instance method: Add rating
noteSchema.methods.addRating = async function (userId, ratingData) {
  // Remove existing rating from same user
  this.ratings = this.ratings.filter((r) => r.userId.toString() !== userId.toString());

  // Add new rating
  this.ratings.push({
    userId,
    ...ratingData,
    ratedAt: new Date(),
  });

  return this.save();
};

// Instance method: Check if user can download
noteSchema.methods.canDownload = function (userId) {
  // Check expiry
  if (this.restrictions.expiryDate && new Date() > this.restrictions.expiryDate) {
    return { allowed: false, reason: 'Resource has expired' };
  }

  // Check max downloads
  if (
    this.restrictions.maxDownloads &&
    this.downloadedBy.filter((d) => d.userId.toString() === userId).length >=
      this.restrictions.maxDownloads
  ) {
    return { allowed: false, reason: 'Download limit exceeded' };
  }

  return { allowed: true };
};

// Instance method: Share note
noteSchema.methods.shareNote = async function (shareData) {
  this.sharedWith.push({
    userId: shareData.userId,
    permissions: shareData.permissions || 'view',
    sharedAt: new Date(),
  });

  return this.save();
};

// Instance method: Publish note
noteSchema.methods.publishNote = async function () {
  this.status = 'published';
  this.publishedAt = new Date();
  this.isActive = true;
  return this.save();
};

// Instance method: Archive note
noteSchema.methods.archiveNote = async function () {
  this.status = 'archived';
  this.archivedAt = new Date();
  this.isActive = false;
  return this.save();
};

// Instance method: Get note summary
noteSchema.methods.getNoteSummary = function () {
  return {
    _id: this._id,
    title: this.title,
    subject: this.subject,
    chapter: this.chapter,
    fileType: this.fileType,
    viewCount: this.viewCount,
    downloadCount: this.downloadCount,
    averageRating: this.averageRating,
    status: this.status,
  };
};

// Static method: Find notes by class and subject
noteSchema.statics.findByClassAndSubject = async function (classId, subject) {
  return this.find({
    class: classId,
    subject,
    status: 'published',
    isActive: true,
  }).sort({ createdAt: -1 });
};

// Static method: Get trending notes
noteSchema.statics.getTrendingNotes = async function (limit = 10) {
  return this.find({ status: 'published', isActive: true })
    .sort({ viewCount: -1 })
    .limit(limit);
};

// Static method: Search notes
noteSchema.statics.searchNotes = async function (searchQuery, classId) {
  return this.find({
    $or: [
      { title: { $regex: searchQuery, $options: 'i' } },
      { description: { $regex: searchQuery, $options: 'i' } },
      { tags: { $in: [new RegExp(searchQuery, 'i')] } },
    ],
    class: classId,
    status: 'published',
    isActive: true,
  });
};

const Note = mongoose.model('Note', noteSchema);

module.exports = Note;
