require('dotenv').config();

const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');

const { connectToDatabase } = require('./config/db');
const Book = require('./models/Book');

const uploadsRoot = path.join(__dirname, '..', 'uploads');
const audioBooksDir = path.join(uploadsRoot, 'audiobooks');

const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.webm']);

function parseArgs(argv) {
  const args = { src: '', replace: false, author: 'Audio Library', tag: 'audiobook' };

  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--replace') {
      args.replace = true;
      continue;
    }
    if (a === '--author') {
      args.author = String(argv[i + 1] || '').trim() || args.author;
      i += 1;
      continue;
    }
    if (a === '--tag') {
      args.tag = String(argv[i + 1] || '').trim() || args.tag;
      i += 1;
      continue;
    }
    positional.push(a);
  }

  args.src = positional[0] ? String(positional[0]).trim() : '';
  return args;
}

function titleFromFilename(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  return base
    .replace(/[_]+/g, ' ')
    .replace(/[-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function sanitizeBaseName(name) {
  return String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ /g, '_')
    .slice(0, 80);
}

async function listAudioFilesRecursive(rootDir) {
  const results = [];
  async function walk(dir) {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        await walk(full);
        continue;
      }
      if (!e.isFile()) continue;
      const ext = path.extname(e.name).toLowerCase();
      if (AUDIO_EXTS.has(ext)) results.push(full);
    }
  }
  await walk(rootDir);
  return results;
}

async function ensureUniqueDestName(destDir, baseName, ext) {
  const safeBase = sanitizeBaseName(baseName) || 'audiobook';
  let candidate = `${safeBase}${ext}`;
  let n = 2;
  while (fs.existsSync(path.join(destDir, candidate))) {
    candidate = `${safeBase}_${n}${ext}`;
    n += 1;
  }
  return candidate;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.src) {
    // eslint-disable-next-line no-console
    console.error('Usage: node src/importAudioBooksFromFolder.js <FOLDER_PATH> [--replace] [--author "..."]');
    process.exit(1);
  }

  const srcFolder = path.resolve(process.cwd(), args.src);
  if (!fs.existsSync(srcFolder) || !fs.statSync(srcFolder).isDirectory()) {
    // eslint-disable-next-line no-console
    console.error(`Source folder not found: ${srcFolder}`);
    process.exit(1);
  }

  await fsp.mkdir(audioBooksDir, { recursive: true });

  const mongoUri = process.env.MONGODB_URI;
  await connectToDatabase(mongoUri);

  if (args.replace) {
    await Book.deleteMany({ tags: args.tag, audioUrl: { $regex: '^/uploads/audiobooks/' } });
  }

  const files = await listAudioFilesRecursive(srcFolder);
  // eslint-disable-next-line no-console
  console.log(`Found ${files.length} audio file(s) under: ${srcFolder}`);

  let copied = 0;
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const filePath of files) {
    const ext = path.extname(filePath).toLowerCase();
    const title = titleFromFilename(filePath) || 'Audio Book';

    const destFileName = await ensureUniqueDestName(audioBooksDir, title, ext);
    const destAbs = path.join(audioBooksDir, destFileName);

    await fsp.copyFile(filePath, destAbs);
    copied += 1;

    const audioUrl = `/uploads/audiobooks/${destFileName}`;

    const existingByUrl = await Book.findOne({ audioUrl }).lean();
    if (existingByUrl) {
      skipped += 1;
      continue;
    }

    const existingByTitle = await Book.findOne({ title }).lean();
    if (existingByTitle && !existingByTitle.audioUrl) {
      await Book.updateOne(
        { _id: existingByTitle._id },
        { $set: { audioUrl }, $addToSet: { tags: args.tag } }
      );
      updated += 1;
      continue;
    }

    await Book.create({
      title,
      author: args.author,
      description: '',
      tags: [args.tag],
      audioUrl,
    });
    created += 1;
  }

  // eslint-disable-next-line no-console
  console.log(
    `Done. Copied=${copied}, Created=${created}, Updated=${updated}, Skipped=${skipped}. Audio files in: ${audioBooksDir}`
  );

  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
