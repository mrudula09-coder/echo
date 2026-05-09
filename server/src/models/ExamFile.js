const mongoose = require('mongoose');

const ExamFileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: '', trim: true },
    originalName: { type: String, default: '' },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    // Relative path under /uploads
    relativePath: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ExamFile', ExamFileSchema);
