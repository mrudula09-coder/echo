require('dotenv').config();
const { connectToDatabase } = require('./config/db');
const Question = require('./models/Question');

async function seedQuestions() {
  await connectToDatabase(process.env.MONGODB_URI);

  const count = await Question.countDocuments();
  if (count > 0) {
    // eslint-disable-next-line no-console
    console.log(`Questions already exist (${count}); skipping seed.`);
    process.exit(0);
  }

  await Question.insertMany([
    {
      title: 'Explain OOP',
      prompt: 'In your own words, explain Object-Oriented Programming and give one example.',
      type: 'short',
    },
    {
      title: 'Operating Systems',
      prompt: 'What is a process? What is a thread? Explain the difference.',
      type: 'short',
    },
    {
      title: 'Quick MCQ',
      prompt: 'Which data structure uses FIFO?',
      type: 'mcq',
      options: ['Stack', 'Queue', 'Tree', 'Graph'],
      answerKey: 'Queue',
    },
  ]);

  // eslint-disable-next-line no-console
  console.log('Seeded sample questions.');
  process.exit(0);
}

seedQuestions().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
