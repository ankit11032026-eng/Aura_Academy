const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true },
    description: { type: String, default: '' },
    subject: { type: String, required: [true, 'Subject is required'], trim: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    dueDate: { type: Date, required: [true, 'Due date is required'] },
    totalMarks: { type: Number, default: 10, min: 1 },
    attachment: { fileName: String, fileUrl: String, fileKey: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

const submissionSchema = new mongoose.Schema(
  {
    assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fileName: String,
    fileUrl: String,
    fileKey: String,
    comment: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
    isLate: { type: Boolean, default: false },
    marks: Number,
    feedback: String,
    gradedAt: Date,
  },
  { timestamps: true }
);

// One submission per student per assignment (re-submitting replaces it)
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

module.exports = {
  Assignment: mongoose.models.Assignment || mongoose.model('Assignment', assignmentSchema),
  AssignmentSubmission:
    mongoose.models.AssignmentSubmission || mongoose.model('AssignmentSubmission', submissionSchema),
};
