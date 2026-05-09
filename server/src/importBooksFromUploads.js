require('dotenv').config();

const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');

const { connectToDatabase } = require('./config/db');
const Book = require('./models/Book');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const BOOKS_DIR = path.join(UPLOADS_DIR, 'books');

const ALLOWED_EXTS = new Set(['.docx', '.pdf', '.epub', '.mp3', '.wav', '.m4a', '.aac', '.ogg']);

function isAllowedFile(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  return ALLOWED_EXTS.has(ext);
}

function titleFromFileName(fileName) {
  const base = path.basename(fileName, path.extname(fileName));
  // "Book1" -> "Book 1", "my_book" -> "My book"
  const spaced = base.replace(/([a-zA-Z])(\d)/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  return spaced || base;
}

function toLines(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

function pickTitleFromText(text, fallbackTitle) {
  const lines = toLines(text).slice(0, 30);
  if (lines.length === 0) return fallbackTitle;

  const isBad = (s) => {
    const t = String(s || '').trim();
    if (!t) return true;
    if (t.length < 4) return true;
    if (t.length > 90) return true;
    const lowered = t.toLowerCase();
    if (lowered === fallbackTitle.toLowerCase()) return true;
    if (/^page\s+\d+$/i.test(t)) return true;
    if (/^chapter\s+\d+$/i.test(t)) return true;
    return false;
  };

  const candidates = lines
    .filter((l) => /[a-zA-Z]/.test(l))
    .filter((l) => !/^by\s+/i.test(l));

  // Prefer a line that looks like a real title (multiple words, no trailing punctuation)
  const best = candidates.find((l) => !isBad(l) && l.split(/\s+/).length >= 2);
  if (best) return best;

  const next = candidates.find((l) => !isBad(l));
  return next || fallbackTitle;
}

function pickAuthorFromText(text, fallbackAuthor) {
  const lines = toLines(text).slice(0, 40);
  const byLine = lines.find((l) => /^by\s+\S+/i.test(l));
  if (!byLine) return fallbackAuthor;
  const author = byLine.replace(/^by\s+/i, '').trim();
  if (!author || author.length > 60) return fallbackAuthor;
  return author;
}

function categoryFromText({ title, text }) {
  const full = `${String(title || '')}\n${String(text || '')}`.toLowerCase();

  // Title-based overrides for your expected Happy books
  if (full.includes('happy prince')) return 'happy';
  if (full.includes('gift of the magi')) return 'happy';

  // Keyword-based categories (pick ONE)
  if (/\b(motivation|motivational|motivate|goal|success|discipline|confidence|habit)\b/.test(full)) {
    return 'motivation';
  }
  if (/\b(inspiration|inspirational|inspire|hope|dream|courage|believe)\b/.test(full)) {
    return 'inspiration';
  }
  if (/\b(happy|joy|joyful|smile|cheer|cheerful|delight|grateful)\b/.test(full)) {
    return 'happy';
  }

  // Default bucket so every book still appears under filters
  return 'inspiration';
}

async function extractDocxText(filePath) {
  const buffer = fs.readFileSync(filePath);
  const result = await mammoth.extractRawText({ buffer });
  return result.value || '';
}

async function main() {
  if (!process.env.MONGODB_URI) {
    // eslint-disable-next-line no-console
    console.error('Missing MONGODB_URI in environment.');
    process.exit(1);
  }

  await connectToDatabase(process.env.MONGODB_URI);

  const replace = process.argv.includes('--replace');
  if (replace) {
    // Only replace books that were imported from uploads/books (keeps /uploads/audiobooks items).
    const result = await Book.deleteMany({ audioUrl: { $regex: '^/uploads/books/' } });
    // eslint-disable-next-line no-console
    console.log(
      `Replace mode: removed ${result.deletedCount || 0} book(s) imported from /uploads/books/.`
    );
  }

  if (!fs.existsSync(BOOKS_DIR)) {
    // eslint-disable-next-line no-console
    console.error(`Missing folder: ${BOOKS_DIR}`);
    process.exit(1);
  }

  const entries = fs.readdirSync(BOOKS_DIR, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .filter((name) => name !== '.gitkeep')
    .filter(isAllowedFile);

  if (files.length === 0) {
    // eslint-disable-next-line no-console
    console.log('No importable files found in uploads/books/.');
    process.exit(0);
  }

  let created = 0;
  let skipped = 0;

  // eslint-disable-next-line no-restricted-syntax
  for (const fileName of files) {
    const urlPath = `/uploads/books/${encodeURIComponent(fileName)}`;
    const absolutePath = path.join(BOOKS_DIR, fileName);
    const ext = path.extname(fileName).toLowerCase();

    // Avoid duplicates by URL
    // eslint-disable-next-line no-await-in-loop
    const existing = await Book.findOne({ audioUrl: urlPath }).lean();
    if (existing) {
      skipped += 1;
      // eslint-disable-next-line no-console
      console.log(`Skip (already exists): ${fileName}`);
      // eslint-disable-next-line no-continue
      continue;
    }

    const fallbackTitle = titleFromFileName(fileName);
    let text = '';
    if (ext === '.docx') {
      // eslint-disable-next-line no-await-in-loop
      text = await extractDocxText(absolutePath);
    }

    const title = text ? pickTitleFromText(text, fallbackTitle) : fallbackTitle;
    const author = text ? pickAuthorFromText(text, 'IOMP') : 'IOMP';
    const category = categoryFromText({ title, text });
    const description = text
      ? `${text.replace(/\s+/g, ' ').trim().slice(0, 180)}${text.length > 180 ? '…' : ''}`
      : 'Imported from server/uploads/books';

    // eslint-disable-next-line no-await-in-loop
    await Book.create({
      title,
      author,
      description,
      tags: ['imported', category],
      audioUrl: urlPath,
    });

    created += 1;
    // eslint-disable-next-line no-console
    console.log(`Added: ${title} (${fileName})`);
  }

  // eslint-disable-next-line no-console
  console.log(`Done. Created: ${created}. Skipped: ${skipped}.`);
  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
