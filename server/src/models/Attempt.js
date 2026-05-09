const mongoose = require('mongoose');

const AttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', default: null },
    examFileId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamFile', default: null },
    // Relative path under /uploads
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    // Optional: typed answer / notes
    textAnswer: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Attempt', AttemptSchema);
