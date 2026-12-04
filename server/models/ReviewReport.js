import mongoose from 'mongoose';

export const REPORT_REASONS = ['spam', 'offensive', 'harassment', 'false_information', 'other'];

const reviewReportSchema = new mongoose.Schema({
  review: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Review',
    required: true,
  },
  reporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  reason: {
    type: String,
    enum: REPORT_REASONS,
    required: true,
  },
  details: {
    type: String,
    trim: true,
    maxlength: 500,
    default: '',
  },
}, {
  timestamps: true,
});

// One report per user per review
reviewReportSchema.index({ review: 1, reporter: 1 }, { unique: true });

const ReviewReport = mongoose.model('ReviewReport', reviewReportSchema);

export default ReviewReport;
