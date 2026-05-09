const mongoose = require('mongoose');

const RecordingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    originalName: { type: String, default: '' },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    // Relative path under /uploads
    relativePath: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Recording', RecordingSchema);
