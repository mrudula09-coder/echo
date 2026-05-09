const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    lastMood: { type: String, default: 'neutral' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', UserSchema);
