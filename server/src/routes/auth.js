const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

function signToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const err = new Error('Missing JWT_SECRET');
    err.statusCode = 500;
    throw err;
  }
  return jwt.sign({}, secret, { subject: String(userId), expiresIn: '7d' });
}

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const username = String(req.body.username || '').trim().toLowerCase();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    if (!username || !email || !phone || !password || !confirmPassword) {
      return res
        .status(400)
        .json({ error: 'Username, email, phone, password, and confirm password are required' });
    }
    if (!/^[a-z0-9._]{3,20}$/.test(username)) {
      return res.status(400).json({
        error: 'Username must be 3-20 chars and contain only letters, numbers, dot, underscore',
      });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existingEmail = await User.findOne({ email }).lean();
    if (existingEmail) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    const existingUsername = await User.findOne({ username }).lean();
    if (existingUsername) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, username, email, phone, passwordHash });
    const token = signToken(user._id);

    res.status(201).json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        lastMood: user.lastMood,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || req.body.email || req.body.username || '')
      .trim()
      .toLowerCase();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/username and password are required' });
    }

    const user = await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(user._id);
    res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        lastMood: user.lastMood,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', async (req, res, next) => {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Missing auth token' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).lean();
    if (!user) return res.status(401).json({ error: 'Invalid user' });

    res.json({
      user: {
        id: String(user._id),
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        lastMood: user.lastMood,
      },
    });
  } catch (err) {
    res.status(401).json({ error: 'Invalid auth token' });
  }
});

module.exports = router;
