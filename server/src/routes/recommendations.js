const express = require('express');
const { requireAuth } = require('../middleware/auth');
const User = require('../models/User');
const Book = require('../models/Book');

const router = express.Router();

const moodToTags = {
  happy: ['happy'],
  motivation: ['motivation'],
  inspiration: ['inspiration'],
};

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).lean();
    const mood = String(req.query.mood || user?.lastMood || 'inspiration');
    const tags = moodToTags[mood] || moodToTags.inspiration;

    const books = await Book.find({ tags: { $in: tags } })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();

    // fallback if tags are empty
    const fallback =
      books.length > 0
        ? []
        : await Book.find({}).sort({ createdAt: -1 }).limit(12).lean();

    res.json({ mood, tags, books: books.length > 0 ? books : fallback });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
