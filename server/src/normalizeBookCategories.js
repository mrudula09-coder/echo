require('dotenv').config();

const { connectToDatabase } = require('./config/db');
const Book = require('./models/Book');

function categoryFromBook(book) {
  const title = String(book.title || '');
  const text = String(book.description || '');
  const full = `${title}\n${text}`.toLowerCase();

  // Title-based overrides for your expected Happy books
  if (full.includes('happy prince')) return 'happy';
  if (full.includes('gift of the magi')) return 'happy';

  if (/\b(motivation|motivational|motivate|goal|success|discipline|confidence|habit)\b/.test(full)) {
    return 'motivation';
  }
  if (/\b(inspiration|inspirational|inspire|hope|dream|courage|believe)\b/.test(full)) {
    return 'inspiration';
  }
  if (/\b(happy|joy|joyful|smile|cheer|cheerful|delight|grateful)\b/.test(full)) {
    return 'happy';
  }

  return 'inspiration';
}

async function main() {
  if (!process.env.MONGODB_URI) {
    // eslint-disable-next-line no-console
    console.error('Missing MONGODB_URI in environment.');
    process.exit(1);
  }

  await connectToDatabase(process.env.MONGODB_URI);

  const cursor = Book.find({ audioUrl: { $regex: '^/uploads/books/' } }).cursor();

  let updated = 0;
  let scanned = 0;

  // eslint-disable-next-line no-restricted-syntax
  for await (const book of cursor) {
    scanned += 1;
    const category = categoryFromBook(book);

    const nextTags = ['imported', category];

    // Only write if it changes.
    const current = Array.isArray(book.tags) ? book.tags : [];
    const same =
      current.length === nextTags.length && current.every((t, i) => String(t) === String(nextTags[i]));

    if (!same) {
      // eslint-disable-next-line no-await-in-loop
      await Book.updateOne({ _id: book._id }, { $set: { tags: nextTags } });
      updated += 1;
    }
  }

  // eslint-disable-next-line no-console
  console.log(`Done. Scanned=${scanned}, Updated=${updated}.`);
  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
