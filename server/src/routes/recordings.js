const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Recording = require('../models/Recording');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const uploadsRoot = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, '..', '..', 'uploads');
const recordingsDir = path.join(uploadsRoot, 'recordings');
fs.mkdirSync(recordingsDir, { recursive: true });

const maxUploadBytes = Number(process.env.MAX_UPLOAD_BYTES || 30_000_000);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, recordingsDir),
  filename: (req, file, cb) => {
    const safeExt = mimeToExt(file.mimetype);
    const stamp = Date.now();
    const rand = Math.random().toString(16).slice(2);
    cb(null, `rec_${stamp}_${rand}${safeExt}`);
  },
});

function mimeToExt(mime) {
  if (mime === 'audio/webm') return '.webm';
  if (mime === 'audio/ogg') return '.ogg';
  if (mime === 'audio/mpeg') return '.mp3';
  if (mime === 'audio/wav' || mime === 'audio/wave' || mime === 'audio/x-wav') return '.wav';
  if (mime === 'audio/mp4') return '.m4a';
  return '';
}

const upload = multer({
  storage,
  limits: { fileSize: maxUploadBytes },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('audio/')) {
      const err = new Error('Only audio uploads are allowed');
      err.statusCode = 400;
      err.expose = true;
      return cb(err);
    }
    cb(null, true);
  },
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const recordings = await Recording.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .lean();
    const withUrls = recordings.map((r) => ({
      ...r,
      fileUrl: `/uploads/${r.relativePath.replace(/\\/g, '/')}`,
    }));
    res.json({ recordings: withUrls });
  } catch (err) {
    next(err);
  }
});

function safeDownloadName(title, ext) {
  const base = String(title || '')
    .trim()
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const fileBase = base ? base.slice(0, 60) : 'recording';
  const safeExt = ext && ext.startsWith('.') ? ext : '';
  return `${fileBase}${safeExt}`;
}

router.get('/:id/download', requireAuth, async (req, res, next) => {
  try {
    const recording = await Recording.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!recording) {
      return res.status(404).json({ error: 'Recording not found' });
    }

    const rel = String(recording.relativePath || '').replace(/\\/g, '/');
    if (!rel || !rel.startsWith('recordings/')) {
      return res.status(400).json({ error: 'Invalid recording path' });
    }

    const absolutePath = path.resolve(uploadsRoot, rel);
    const recordingsRootResolved = path.resolve(recordingsDir);
    if (!absolutePath.startsWith(recordingsRootResolved)) {
      return res.status(400).json({ error: 'Invalid recording path' });
    }

    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: 'Recording file missing on server' });
    }

    const ext = path.extname(absolutePath);
    const downloadName = safeDownloadName(recording.title, ext);
    res.setHeader('Content-Type', recording.mimeType || 'application/octet-stream');
    res.download(absolutePath, downloadName);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, upload.single('audio'), async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Title is required' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Audio file is required' });
    }

    const relativePath = path.join('recordings', req.file.filename);

    const recording = await Recording.create({
      userId: req.user.id,
      title,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      relativePath,
    });

    res.status(201).json({
      recording: {
        ...recording.toObject(),
        fileUrl: `/uploads/${relativePath.replace(/\\/g, '/')}`,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
