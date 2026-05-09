require('dotenv').config();
const { connectToDatabase } = require('./config/db');
const Book = require('./models/Book');

async function seed() {
  await connectToDatabase(process.env.MONGODB_URI);

  const seedBooks = [
    // Happy
    {
      title: 'The Happy Prince',
      author: 'Oscar Wilde',
      description: 'A short classic story (public domain).',
      tags: ['happy'],
      audioUrl: '',
    },
    {
      title: 'The Gift of the Magi',
      author: 'O. Henry',
      description: 'A classic short story (public domain).',
      tags: ['happy'],
      audioUrl: '',
    },

    // Motivation
    {
      title: 'As a Man Thinketh',
      author: 'James Allen',
      description: 'Short motivational philosophy (public domain).',
      tags: ['motivation'],
      audioUrl: '/api/demo-audio.wav',
    },
    {
      title: 'A Message to Garcia',
      author: 'Elbert Hubbard',
      description: 'A brief essay on initiative and responsibility (public domain).',
      tags: ['motivation'],
      audioUrl: '',
    },

    // Inspiration
    {
      title: 'Self-Reliance',
      author: 'Ralph Waldo Emerson',
      description: 'An essay encouraging independent thinking (public domain).',
      tags: ['inspiration'],
      audioUrl: '',
    },
    {
      title: 'The Road Not Taken',
      author: 'Robert Frost',
      description: 'A poem about choices and reflection.',
      tags: ['inspiration'],
      audioUrl: '',
    },
  ];

  let created = 0;
  let skipped = 0;

  // eslint-disable-next-line no-restricted-syntax
  for (const b of seedBooks) {
    // eslint-disable-next-line no-await-in-loop
    const exists = await Book.findOne({ title: b.title, author: b.author }).lean();
    if (exists) {
      skipped += 1;
      // eslint-disable-next-line no-continue
      continue;
    }
    // eslint-disable-next-line no-await-in-loop
    await Book.create(b);
    created += 1;
  }

  // eslint-disable-next-line no-console
  console.log(`Seed complete. Created: ${created}. Skipped: ${skipped}.`);
  process.exit(0);
}

seed().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
