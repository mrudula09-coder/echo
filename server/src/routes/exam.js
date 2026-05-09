const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');

const { requireAuth } = require('../middleware/auth');
const Question = require('../models/Question');
const Attempt = require('../models/Attempt');
const ExamFile = require('../models/ExamFile');

const router = express.Router();

const uploadsRoot = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, '..', '..', 'uploads');
const attemptsDir = path.join(uploadsRoot, 'exam');
const filesDir = path.join(uploadsRoot, 'exam_files');
fs.mkdirSync(attemptsDir, { recursive: true });
fs.mkdirSync(filesDir, { recursive: true });

const maxUploadBytes = Number(process.env.MAX_UPLOAD_BYTES || 30_000_000);

function mimeToExt(mime) {
  if (mime === 'audio/webm') return '.webm';
  if (mime === 'audio/ogg') return '.ogg';
  if (mime === 'audio/mpeg') return '.mp3';
  if (mime === 'audio/wav' || mime === 'audio/wave' || mime === 'audio/x-wav') return '.wav';
  if (mime === 'audio/mp4') return '.m4a';
  return '';
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, attemptsDir),
  filename: (req, file, cb) => {
    const safeExt = mimeToExt(file.mimetype);
    const stamp = Date.now();
    const rand = Math.random().toString(16).slice(2);
    cb(null, `attempt_${stamp}_${rand}${safeExt}`);
  },
});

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

function docMimeToExt(mime) {
  if (mime === 'application/pdf') return '.pdf';
  if (mime === 'application/msword') return '.doc';
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return '.docx';
  return '';
}

const filesStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, filesDir),
  filename: (req, file, cb) => {
    const safeExt = docMimeToExt(file.mimetype);
    const stamp = Date.now();
    const rand = Math.random().toString(16).slice(2);
    cb(null, `examfile_${stamp}_${rand}${safeExt}`);
  },
});

const uploadExamFile = multer({
  storage: filesStorage,
  limits: { fileSize: maxUploadBytes },
  fileFilter: (req, file, cb) => {
    const okMimes = new Set([
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]);
    if (!file.mimetype || !okMimes.has(file.mimetype)) {
      const err = new Error('Only PDF or Word (DOC/DOCX) uploads are allowed');
      err.statusCode = 400;
      err.expose = true;
      return cb(err);
    }
    cb(null, true);
  },
});

function safeDownloadName(name, ext) {
  const base = String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const fileBase = base ? base.slice(0, 80) : 'exam-file';
  const safeExt = ext && ext.startsWith('.') ? ext : '';
  return `${fileBase}${safeExt}`;
}

function safeAttemptDownloadName(label, ext) {
  const base = String(label || '')
    .trim()
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const fileBase = base ? base.slice(0, 80) : 'exam-answer';
  const safeExt = ext && ext.startsWith('.') ? ext : '';
  return `${fileBase}${safeExt}`;
}

function normalizeText(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[ \u00A0]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitSentences(text) {
  const cleaned = normalizeText(text).replace(/\n+/g, ' ');
  const raw = cleaned.split(/(?<=[.!?])\s+/);
  return raw.map((s) => s.trim()).filter(Boolean);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const STOPWORDS = new Set(
  [
    'the','a','an','and','or','but','if','then','else','when','while','for','to','of','in','on','at','by','with','from','as',
    'is','are','was','were','be','been','being','it','this','that','these','those','we','you','they','he','she','i','me','my',
    'our','your','their','his','her','its','not','no','yes','do','does','did','doing','can','could','may','might','will','would',
    'should','must','also','than','such','into','over','under','between','about','because','during','before','after','above','below',
  ].map((s) => s.toLowerCase())
);

function pickImportantWords(text, limit = 40) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .filter((w) => w.length >= 5)
    .filter((w) => !STOPWORDS.has(w))
    .filter((w) => !/^\d+$/.test(w));

  const freq = new Map();
  for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => w)
    .slice(0, limit);
}

function generateMcqsFromText(text, count = 5) {
  const cleaned = normalizeText(text);
  let sentences = splitSentences(cleaned)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 40 && s.length <= 240);

  // Fallback: PDFs sometimes come without punctuation; chunk by words.
  if (!sentences.length) {
    const words = cleaned.replace(/\n+/g, ' ').split(/\s+/).filter(Boolean);
    const chunkSize = 26;
    for (let i = 0; i < Math.min(words.length, 26 * 25); i += chunkSize) {
      const chunk = words.slice(i, i + chunkSize).join(' ').trim();
      if (chunk.length >= 40) sentences.push(`${chunk}.`);
      if (sentences.length >= 20) break;
    }
  }

  const keywords = pickImportantWords(text, 60);
  const questions = [];

  for (const sentence of sentences) {
    if (questions.length >= count) break;

    const lowered = sentence.toLowerCase();
    const target = keywords.find((w) => lowered.includes(w));
    if (!target) continue;

    const blanked = sentence.replace(new RegExp(`\\b${target}\\b`, 'i'), '____');
    if (!blanked.includes('____')) continue;

    const decoys = keywords.filter((w) => w !== target).slice(0, 15);
    if (decoys.length < 3) continue;
    const options = shuffle([target, ...shuffle(decoys).slice(0, 3)]).map((o) => {
      // preserve original casing style (title-ish)
      return o.length ? o[0].toUpperCase() + o.slice(1) : o;
    });
    const answerKey = options.find((o) => o.toLowerCase() === target.toLowerCase()) || '';
    if (!answerKey) continue;

    questions.push({
      title: `MCQ ${questions.length + 1}`,
      prompt: `Fill in the blank:\n\n${blanked}`,
      type: 'mcq',
      options,
      answerKey,
    });
  }

  return questions;
}

async function extractExamFileText({ absolutePath, mimeType }) {
  const buffer = fs.readFileSync(absolutePath);
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const result = await mammoth.extractRawText({ buffer });
    return result.value || '';
  }
  if (mimeType === 'application/pdf') {
    const result = await pdfParse(buffer);
    return result.text || '';
  }
  // legacy .doc isn't supported for extraction here
  return '';
}

async function buildDefaultQuestionsForFile({ label, absolutePath, mimeType }) {
  const base = String(label || 'this file').trim() || 'this file';
  let extracted = '';
  try {
    if (absolutePath && mimeType) {
      extracted = await extractExamFileText({ absolutePath, mimeType });
    }
  } catch {
    extracted = '';
  }

  const mcqs = extracted ? generateMcqsFromText(extracted, 5) : [];

  const shortQs = [
    {
      title: 'Summary',
      prompt: `Summarize ${base} in your own words (5–8 lines).`,
      type: 'short',
    },
    {
      title: 'Key points',
      prompt: `List 8–10 key points from ${base}. For each point, write 1 sentence explaining it.`,
      type: 'short',
    },
    {
      title: 'Definitions',
      prompt: `Pick 5 important terms from ${base} and define each one clearly.`,
      type: 'short',
    },
    {
      title: 'Explain & example',
      prompt: `Explain the most important concept in ${base} and give one real-world example.`,
      type: 'short',
    },
  ];

  // Put MCQs first so UI defaults to MCQ.
  return [...mcqs, ...shortQs];
}

router.get('/questions', requireAuth, async (req, res, next) => {
  try {
    // Global questions only (not tied to a specific uploaded file)
    const questions = await Question.find({ examFileId: null }).sort({ createdAt: -1 }).lean();
    res.json({ questions });
  } catch (err) {
    next(err);
  }
});

router.get('/files/:id/questions', requireAuth, async (req, res, next) => {
  try {
    const fileRecord = await ExamFile.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!fileRecord) return res.status(404).json({ error: 'Exam file not found' });

    const questions = await Question.find({
      examFileId: fileRecord._id,
      userId: req.user.id,
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ questions });
  } catch (err) {
    next(err);
  }
});

router.post('/files/:id/questions/seed', requireAuth, async (req, res, next) => {
  try {
    const fileRecord = await ExamFile.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!fileRecord) return res.status(404).json({ error: 'Exam file not found' });

    const existing = await Question.countDocuments({ examFileId: fileRecord._id, userId: req.user.id });
    if (existing > 0) {
      const questions = await Question.find({ examFileId: fileRecord._id, userId: req.user.id })
        .sort({ createdAt: -1 })
        .lean();
      return res.json({ questions, seeded: false });
    }

    const label = fileRecord.title || fileRecord.originalName || 'this file';
    const rel = String(fileRecord.relativePath || '').replace(/\\/g, '/');
    const absolutePath = rel ? path.resolve(uploadsRoot, rel) : '';
    const built = await buildDefaultQuestionsForFile({
      label,
      absolutePath: fs.existsSync(absolutePath) ? absolutePath : '',
      mimeType: fileRecord.mimeType,
    });

    const defaults = built.map((q) => ({
      ...q,
      userId: req.user.id,
      examFileId: fileRecord._id,
    }));

    await Question.insertMany(defaults);
    const questions = await Question.find({ examFileId: fileRecord._id, userId: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    res.status(201).json({ questions, seeded: true });
  } catch (err) {
    next(err);
  }
});

router.get('/files', requireAuth, async (req, res, next) => {
  try {
    const files = await ExamFile.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    const normalized = files.map((f) => ({
      ...f,
      fileUrl: `/uploads/${String(f.relativePath || '').replace(/\\/g, '/')}`,
    }));
    res.json({ files: normalized });
  } catch (err) {
    next(err);
  }
});

router.post('/files', requireAuth, uploadExamFile.single('file'), async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!req.file) return res.status(400).json({ error: 'File is required' });

    const relativePath = path.join('exam_files', req.file.filename);

    const record = await ExamFile.create({
      userId: req.user.id,
      title,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      relativePath,
    });

    // Auto-seed a small set of file-specific questions (idempotent)
    const existing = await Question.countDocuments({ examFileId: record._id, userId: req.user.id });
    if (existing === 0) {
      const label = title || req.file.originalname || 'this file';
      const absolutePath = path.resolve(uploadsRoot, relativePath.replace(/\\/g, '/'));
      const built = await buildDefaultQuestionsForFile({
        label,
        absolutePath: fs.existsSync(absolutePath) ? absolutePath : '',
        mimeType: req.file.mimetype,
      });
      const defaults = built.map((q) => ({
        ...q,
        userId: req.user.id,
        examFileId: record._id,
      }));
      await Question.insertMany(defaults);
    }

    res.status(201).json({
      file: {
        ...record.toObject(),
        fileUrl: `/uploads/${relativePath.replace(/\\/g, '/')}`,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/files/:id/download', requireAuth, async (req, res, next) => {
  try {
    const record = await ExamFile.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!record) return res.status(404).json({ error: 'File not found' });

    const rel = String(record.relativePath || '').replace(/\\/g, '/');
    if (!rel || !rel.startsWith('exam_files/')) {
      return res.status(400).json({ error: 'Invalid file path' });
    }

    const absolutePath = path.resolve(uploadsRoot, rel);
    const filesRootResolved = path.resolve(filesDir);
    if (!absolutePath.startsWith(filesRootResolved)) {
      return res.status(400).json({ error: 'Invalid file path' });
    }

    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: 'File missing on server' });
    }

    const ext = path.extname(absolutePath);
    const label = record.title || record.originalName || 'exam-file';
    res.setHeader('Content-Type', record.mimeType || 'application/octet-stream');
    res.download(absolutePath, safeDownloadName(label, ext));
  } catch (err) {
    next(err);
  }
});

router.post('/attempts', requireAuth, upload.single('audio'), async (req, res, next) => {
  try {
    const questionId = String(req.body.questionId || '').trim();
    const examFileId = String(req.body.examFileId || '').trim();
    const textAnswer = String(req.body.textAnswer || '').trim();

    if (!questionId && !examFileId) {
      return res.status(400).json({ error: 'Pick a question or upload/select a file' });
    }

    let question = null;
    if (questionId) {
      question = await Question.findById(questionId).lean();
      if (!question) return res.status(404).json({ error: 'Question not found' });
    }

    let fileRecord = null;
    if (examFileId) {
      fileRecord = await ExamFile.findOne({ _id: examFileId, userId: req.user.id }).lean();
      if (!fileRecord) return res.status(404).json({ error: 'Exam file not found' });
    }

    if (!req.file) return res.status(400).json({ error: 'Audio file is required' });

    const relativePath = path.join('exam', req.file.filename);

    const attempt = await Attempt.create({
      userId: req.user.id,
      questionId: questionId || null,
      examFileId: examFileId || null,
      relativePath,
      mimeType: req.file.mimetype,
      size: req.file.size,
      textAnswer,
    });

    res.status(201).json({
      attempt: {
        ...attempt.toObject(),
        fileUrl: `/uploads/${relativePath.replace(/\\/g, '/')}`,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/attempts', requireAuth, async (req, res, next) => {
  try {
    const attempts = await Attempt.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('questionId')
      .populate('examFileId')
      .lean();

    const normalized = attempts.map((a) => ({
      ...a,
      fileUrl: `/uploads/${String(a.relativePath || '').replace(/\\/g, '/')}`,
    }));

    res.json({ attempts: normalized });
  } catch (err) {
    next(err);
  }
});

router.get('/attempts/:id/download', requireAuth, async (req, res, next) => {
  try {
    const attempt = await Attempt.findOne({ _id: req.params.id, userId: req.user.id })
      .populate('questionId')
      .populate('examFileId')
      .lean();

    if (!attempt) return res.status(404).json({ error: 'Attempt not found' });

    const rel = String(attempt.relativePath || '').replace(/\\/g, '/');
    if (!rel || !rel.startsWith('exam/')) {
      return res.status(400).json({ error: 'Invalid attempt path' });
    }

    const absolutePath = path.resolve(uploadsRoot, rel);
    const attemptsRootResolved = path.resolve(attemptsDir);
    if (!absolutePath.startsWith(attemptsRootResolved)) {
      return res.status(400).json({ error: 'Invalid attempt path' });
    }

    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: 'Attempt audio missing on server' });
    }

    const ext = path.extname(absolutePath);
    const label =
      (attempt.examFileId && (attempt.examFileId.title || attempt.examFileId.originalName)) ||
      (attempt.questionId && (attempt.questionId.text || attempt.questionId.question)) ||
      'exam-answer';

    res.setHeader('Content-Type', attempt.mimeType || 'application/octet-stream');
    res.download(absolutePath, safeAttemptDownloadName(label, ext));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
