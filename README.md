# echo (Books + Audiobooks + Voice Recorder)

A minimal MERN app:
- Browse books
- Play a book’s audiobook audio (HTML5 `<audio>`)
- Login/signup (so recommendations + recordings are personalized)
- Mood analysis from typed text (sentiment analysis)
- Book recommendations based on mood + tags
- Record your own audio in the browser and upload it
- View and play back your uploaded recordings later
- Exam practice: question bank + record spoken answers + attempt history

## Prerequisites
- Node.js 18+ (recommended)
- A MongoDB instance (local MongoDB or MongoDB Atlas)

## Setup

### 1) Server env
Copy and edit:
- `server/.env.example` → `server/.env`

Example:
```
PORT=3001
MONGODB_URI=mongodb://127.0.0.1:27017/echo
CORS_ORIGIN=http://localhost:5173
JWT_SECRET=replace_me_with_a_long_random_string
MAX_UPLOAD_BYTES=30000000
```

### 2) Client env
Copy and edit:
- `client/.env.example` → `client/.env`

Example:
```
VITE_API_URL=http://localhost:3001
```

## Install

In two terminals:

### Server
```
cd server
npm install
```

### Client
```
cd client
npm install
```

## Seed sample books
```
cd server
npm run seed
```

## Seed sample exam questions
```
cd server
npm run seed:questions
```

One seeded book points at a tiny generated demo WAV (`/api/demo-audio.wav`) so you can immediately see the audiobook player working.

## Run

### Terminal 1: API
```
cd server
npm run dev
```

### Terminal 2: Web
```
cd client
npm run dev
```

Open the URL printed by Vite (usually `http://localhost:5173`).

### Auth flow
- Signup uses: `username`, `email`, `phone`, `password`, `confirm password` (name is optional).
- Login accepts: `email OR username` + `password`.

## Notes
- Uploaded recordings are stored on disk at `server/uploads/recordings/` and served at `/uploads/...`.
- Exam answer recordings are stored at `server/uploads/exam/`.
- Recording uses the browser MediaRecorder API; Chrome/Edge are the smoothest on Windows.
