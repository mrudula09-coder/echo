const express = require('express');
const { requireAuth } = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();

function textToMood(text) {
  const t = String(text || '').toLowerCase();
  const hasAny = (words) => words.some((w) => t.includes(w));

  // Simple direct keyword matching (no sentiment scoring).
  if (hasAny(['motivate', 'motivation', 'discipline', 'goal', 'success', 'focus', 'confidence'])) {
    return 'motivation';
  }
  if (hasAny(['inspire', 'inspiration', 'hope', 'dream', 'courage', 'believe'])) {
    return 'inspiration';
  }
  if (hasAny(['happy', 'joy', 'excited', 'grateful', 'great', 'good'])) return 'happy';

  // If user writes negative/stress words, give inspiration books.
  if (hasAny(['stress', 'stressed', 'anxious', 'anxiety', 'tired', 'overwhelmed', 'pressure'])) {
    return 'inspiration';
  }
  if (hasAny(['sad', 'depressed', 'lonely', 'cry', 'upset', 'down'])) return 'inspiration';

  // Default
  return 'inspiration';
}

router.post('/analyze', requireAuth, async (req, res, next) => {
  try {
    const text = String(req.body.text || '').trim();
    if (!text) return res.status(400).json({ error: 'Text is required' });

    const mood = textToMood(text);

    await User.findByIdAndUpdate(req.user.id, { lastMood: mood });

    res.json({
      mood,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).lean();
    if (!user) return res.status(401).json({ error: 'Invalid user' });
    res.json({ lastMood: user.lastMood || 'neutral' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
