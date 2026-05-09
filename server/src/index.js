require('dotenv').config();

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');

const { connectToDatabase } = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');

const authRouter = require('./routes/auth');
const booksRouter = require('./routes/books');
const recordingsRouter = require('./routes/recordings');
const moodRouter = require('./routes/mood');
const recommendationsRouter = require('./routes/recommendations');
const examRouter = require('./routes/exam');

const PORT = Number(process.env.PORT || 3001);
const MONGODB_URI = process.env.MONGODB_URI;

async function main() {
  await connectToDatabase(MONGODB_URI);

  const app = express();

  const corsOriginsRaw = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const corsOrigins = corsOriginsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const isProd = process.env.NODE_ENV === 'production';

  app.use(
    cors({
      origin(origin, callback) {
        // allow non-browser requests (no Origin header)
        if (!origin) return callback(null, true);

        if (corsOrigins.includes(origin)) return callback(null, true);

        if (!isProd) {
          const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
          if (isLocalhost) return callback(null, true);
        }

        return callback(null, false);
      },
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(morgan('dev'));

  const uploadsDir = process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(__dirname, '..', 'uploads');
  app.use('/uploads', express.static(uploadsDir));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/mood', moodRouter);
  app.use('/api/recommendations', recommendationsRouter);
  app.use('/api/exam', examRouter);

  // Small, generated WAV so the book audio player works without bundling any media.
  app.get('/api/demo-audio.wav', (req, res) => {
    const wav = createSineWav({
      seconds: 1.2,
      sampleRate: 44100,
      frequencyHz: 440,
      amplitude: 0.2,
    });
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wav.length));
    res.end(wav);
  });

  app.use('/api/books', booksRouter);
  app.use('/api/recordings', recordingsRouter);

  app.use(errorHandler);

  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`API listening on http://localhost:${PORT}`);
  });
}

function createSineWav({ seconds, sampleRate, frequencyHz, amplitude }) {
  const numSamples = Math.floor(seconds * sampleRate);
  const bytesPerSample = 2; // 16-bit PCM
  const dataSize = numSamples * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // audio format = PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * bytesPerSample, 28);
  buffer.writeUInt16LE(bytesPerSample, 32);
  buffer.writeUInt16LE(16, 34);

  // data chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const sample = Math.sin(2 * Math.PI * frequencyHz * t);
    const v = Math.max(-1, Math.min(1, sample * amplitude));
    const int16 = Math.round(v * 32767);
    buffer.writeInt16LE(int16, 44 + i * 2);
  }

  return buffer;
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
