const mongoose = require('mongoose');

const BookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    tags: { type: [String], default: [] },
    // Optional: URL to an audiobook file served from /uploads/... or any public URL
    audioUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Book', BookSchema);
