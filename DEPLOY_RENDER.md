# Deploy (Render + MongoDB Atlas)

This project is a full-stack app:
- **Server**: Node/Express in `server/`
- **Client**: Vite/React in `client/`
- **DB**: MongoDB (recommended: MongoDB Atlas)

## 1) Push to GitHub

1. Create a new GitHub repo (example: `echo`).
2. Add the remote and push:

```bash
git remote add origin https://github.com/<you>/<repo>.git
git branch -M main
git push -u origin main
```

## 2) Create MongoDB Atlas (Free Tier)

1. Create a cluster.
2. Create a DB user + password.
3. Network access:
   - For quickest setup: allow `0.0.0.0/0` (you can tighten later).
4. Copy the connection string (URI), e.g.

```
mongodb+srv://<user>:<pass>@<cluster>/<db>?retryWrites=true&w=majority
```

## 3) Deploy the server (Render Web Service)

1. Render → **New** → **Web Service** → connect your GitHub repo.
2. **Root Directory**: `server`
3. **Build Command**: `npm install`
4. **Start Command**: `npm start`
5. **Environment Variables** (Render → Environment):

- `MONGODB_URI` = your Atlas URI
- `JWT_SECRET` = a long random string
- `NODE_ENV` = `production`
- `CORS_ORIGIN` = your client URL (Render Static Site URL)
- `MAX_UPLOAD_BYTES` = optional (default 30000000)

### Persistent uploads (recommended)

This app stores uploads (recordings, exam files, attempts) on disk.

If your Render plan supports it, add a **Disk**:
- Mount path: `/var/data`

Then set:
- `UPLOADS_DIR=/var/data`

If you don’t configure a disk, uploaded files may be lost on restart/redeploy.

## 4) Deploy the client (Render Static Site)

1. Render → **New** → **Static Site** → same GitHub repo.
2. **Root Directory**: `client`
3. **Build Command**: `npm install && npm run build`
4. **Publish Directory**: `dist`
5. **Environment Variables**:

- `VITE_API_URL` = your server URL (example: `https://<server>.onrender.com`)

## 5) Seed data (optional)

From your local machine, set `server/.env` to point to Atlas and run:

```bash
npm run seed
```

This runs the server seed scripts.
