const express = require('express');
const path = require('path');
const fs = require('fs');
const Book = require('../models/Book');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const uploadsRoot = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, '..', '..', 'uploads');
const audioBooksDir = path.join(uploadsRoot, 'audiobooks');

function extToMime(ext) {
  const e = String(ext || '').toLowerCase();
  if (e === '.mp3') return 'audio/mpeg';
  if (e === '.wav') return 'audio/wav';
  if (e === '.m4a') return 'audio/mp4';
  if (e === '.aac') return 'audio/aac';
  if (e === '.ogg') return 'audio/ogg';
  if (e === '.webm') return 'audio/webm';
  return 'application/octet-stream';
}

function safeDownloadName(title, ext) {
  const base = String(title || '')
    .trim()
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const fileBase = base ? base.slice(0, 80) : 'audiobook';
  const safeExt = ext && ext.startsWith('.') ? ext : '';
  return `${fileBase}${safeExt}`;
}

router.get('/', async (req, res, next) => {
  try {
    const books = await Book.find({}).sort({ createdAt: -1 }).lean();
    res.json({ books });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id).lean();
    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }
    res.json({ book });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/audio/download', requireAuth, async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id).lean();
    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    const audioUrl = String(book.audioUrl || '').trim();
    if (!audioUrl) {
      return res.status(404).json({ error: 'No audio for this book' });
    }
    if (!audioUrl.startsWith('/uploads/audiobooks/')) {
      return res.status(400).json({ error: 'Audio download is only supported for uploaded audiobooks' });
    }

    const rel = audioUrl.replace(/^\/uploads\//, '').replace(/\\/g, '/');
    if (!rel.startsWith('audiobooks/')) {
      return res.status(400).json({ error: 'Invalid audio path' });
    }

    const absolutePath = path.resolve(uploadsRoot, rel);
    const audioRootResolved = path.resolve(audioBooksDir);
    if (!absolutePath.startsWith(audioRootResolved)) {
      return res.status(400).json({ error: 'Invalid audio path' });
    }

    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: 'Audio file missing on server' });
    }

    const ext = path.extname(absolutePath);
    res.setHeader('Content-Type', extToMime(ext));
    res.download(absolutePath, safeDownloadName(book.title, ext));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
