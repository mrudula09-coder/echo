require('dotenv').config();
const { connectToDatabase } = require('./config/db');
const Book = require('./models/Book');

async function seed() {
  await connectToDatabase(process.env.MONGODB_URI);

  const count = await Book.countDocuments();
  if (count > 0) {
    // eslint-disable-next-line no-console
    console.log(`Books already exist (${count}); skipping seed.`);
    process.exit(0);
  }

  await Book.insertMany([
    {
      title: 'Pride and Prejudice',
      author: 'Jane Austen',
      description:
        'Classic novel (public domain). This demo stores only metadata; add your own audiobook file URL if you have one.',
      tags: ['fiction', 'adventure', 'general'],
      audioUrl: '/api/demo-audio.wav',
    },
    {
      title: 'The Adventures of Sherlock Holmes',
      author: 'Arthur Conan Doyle',
      description:
        'Short stories (public domain). This demo stores only metadata; add your own audiobook file URL if you have one.',
      tags: ['fiction', 'mystery', 'general'],
      audioUrl: '',
    },
  ]);

  // eslint-disable-next-line no-console
  console.log('Seeded sample books.');
  process.exit(0);
}

seed().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
