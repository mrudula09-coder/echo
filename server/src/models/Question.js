const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema(
  {
    // Optional ownership / scoping
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    // Optional association to an uploaded exam file
    examFileId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamFile', default: null, index: true },
    title: { type: String, required: true, trim: true },
    prompt: { type: String, required: true },
    type: { type: String, enum: ['mcq', 'short'], default: 'short' },
    options: { type: [String], default: [] },
    answerKey: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Question', QuestionSchema);
