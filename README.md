# DocLens

**Your Documents. Your Knowledge. One Conversation.**

A full-stack **Retrieval-Augmented Generation (RAG)** document intelligence application built with React, Vite, Express, MongoDB, ChromaDB, local `Xenova/all-MiniLM-L6-v2` embeddings, and Google Gemini.

**GitHub:** [https://github.com/deepak-lala/DocLens---AI-Powered-Document-Intelligence](https://github.com/deepak-lala/DocLens---AI-Powered-Document-Intelligence)  
**Backend API (Render):** [https://doclens-backend-wi6c.onrender.com](https://doclens-backend-wi6c.onrender.com) ([health check](https://doclens-backend-wi6c.onrender.com/api/health))

Built by **Deepak Kumar Gupta** · © Deepak Kumar Gupta. All rights reserved.

---

## Features

- **JWT authentication** — Register, sign in, bcrypt password hashing, and per-user data isolation.
- **Document management** — Drag-and-drop upload for PDF, TXT, and Markdown (`.md`) files up to 10 MB, with chunk metadata and inline delete confirmation.
- **Grounded Q&A with source citations** — Ask questions about any selected document and inspect expandable source excerpts with relevance scores.
- **Formatted AI responses** — Safe rendering for headings, bold/italic text, lists, inline code, and fenced code blocks.
- **Per-document chat history** — Past Q&A saved to MongoDB and searchable per document in a collapsible history drawer.
- **Responsive SaaS UI** — Clean light interface with collapsible sidebar and history drawers on tablet and mobile.

---

## Architecture

```text
User uploads PDF / TXT / MD (max 10 MB)
       ↓
Text extraction → Chunking (~800 chars, 100 overlap) → Xenova/all-MiniLM-L6-v2 embeddings → ChromaDB
       ↓
MongoDB stores user accounts, document metadata, and chat history
       ↓
User asks a question (scoped to selected document + last 6 messages)
       ↓
Query embedding → ChromaDB cosine similarity search → Top-K chunks → Gemini (gemini-3.5-flash-lite)
       ↓
JSON answer + source citations returned to UI and saved in MongoDB chat history
```

---

## Tech Stack

| Layer      | Technology                                     |
| ---------- | ---------------------------------------------- |
| Frontend   | React 18, Vite 5                               |
| Backend    | Node.js, Express 4                             |
| Database   | MongoDB (Mongoose — users, documents, history) |
| Vector DB  | ChromaDB (embeddings + chunk text)             |
| Embeddings | `Xenova/all-MiniLM-L6-v2` (local, free)        |
| LLM        | Google Gemini `gemini-3.5-flash-lite`          |

---

## Prerequisites

- **Node.js** 18+
- **MongoDB** — free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (recommended) or local MongoDB / Docker
- **ChromaDB** — Python (`pip install chromadb`) or Docker (needed for document upload and RAG search)
- **Gemini API key** — free key from [Google AI Studio](https://aistudio.google.com/apikey) (needed for AI Q&A)

---

## Local Setup

### 1. Install dependencies

From the project root:

```bash
npm run install:all
```

### 2. Configure `backend/.env`

Copy `backend/.env.example` to `backend/.env` and fill in your credentials:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/rag-app?retryWrites=true&w=majority
GEMINI_API_KEY=your_gemini_api_key_here
JWT_SECRET=change_this_to_a_long_random_secret
CHROMA_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
```

| Variable         | Required | Purpose                                                |
| ---------------- | -------- | ------------------------------------------------------ |
| `MONGODB_URI`    | Yes      | MongoDB connection string (Atlas or local)             |
| `JWT_SECRET`     | Yes      | Secret string used to sign/verify JWT login tokens     |
| `GEMINI_API_KEY` | For Q&A  | Google Gemini API key for generating answers           |
| `GEMINI_MODEL`   | No       | Gemini model ID (default: `gemini-3.5-flash-lite`)     |
| `CHROMA_URL`     | For RAG  | ChromaDB URL (default: `http://localhost:8000`)        |
| `FRONTEND_URL`   | Yes      | Comma-separated allowed CORS origins                   |
| `PORT`           | No       | Backend port (default: `5000`)                         |

Leave `frontend/.env` unset for local development — Vite automatically proxies `/api` requests to `http://localhost:5000`.

### 3. Start ChromaDB (and MongoDB if using Docker)

**Option A — Docker (starts both MongoDB + ChromaDB):**

```bash
docker compose up -d
```

*(If using Docker MongoDB, set `MONGODB_URI=mongodb://localhost:27017/rag-app` in `backend/.env`.)*

**Option B — Python ChromaDB + MongoDB Atlas:**

```bash
pip install chromadb
chroma run --path ./chroma_data --port 8000
```

### 4. Start DocLens (backend + frontend together)

From the project root:

```bash
npm run dev
```

Or run them in separate terminals:

```bash
# Backend (http://localhost:5000)
npm run dev:backend

# Frontend (http://localhost:3000)
npm run dev:frontend
```

Open **http://localhost:3000** in your browser and create an account.

*(For UI-only preview without a backend running, open `http://localhost:3000/?preview=dashboard` in development mode.)*

---

## API Endpoints

### Health (Public)
- `GET /api/health` — Returns `{ "status": "ok", "service": "doclens-api" }`

### Auth — `backend/src/routes/auth.js`
| Method | Endpoint                          | Auth | Description                          |
| ------ | --------------------------------- | ---- | ------------------------------------ |
| POST   | `/api/auth/register`              | No   | Create account; returns JWT + user   |
| POST   | `/api/auth/login`                 | No   | Sign in; returns JWT + user          |
| GET    | `/api/auth/me`                    | Yes  | Return authenticated user            |
| GET    | `/api/auth/chat-history?documentId=` | Yes | Past Q&A for a document (max 50)   |

### Documents — `backend/src/routes/documents.js`
| Method | Endpoint                | Auth | Description                                        |
| ------ | ----------------------- | ---- | -------------------------------------------------- |
| GET    | `/api/documents`        | Yes  | List current user's documents                      |
| POST   | `/api/documents/upload` | Yes  | Upload PDF, TXT, or MD (`file`, max 10 MB)         |
| DELETE | `/api/documents/:id`    | Yes  | Delete document, vector chunks, history, and file  |

### Chat — `backend/src/routes/chat.js`
| Method | Endpoint    | Auth | Description                                                   |
| ------ | ----------- | ---- | ------------------------------------------------------------- |
| POST   | `/api/chat` | Yes  | Ask a question; returns JSON `{ answer, sources }`            |

> Note: This repository implements non-streaming JSON Q&A on `POST /api/chat`.

---

## Root Scripts

| Command               | Purpose                                             |
| --------------------- | --------------------------------------------------- |
| `npm run install:all` | Install backend and frontend dependencies           |
| `npm run dev`         | Start backend (`5000`) and frontend (`3000`)        |
| `npm run dev:backend` | Start Express backend only                          |
| `npm run dev:frontend`| Start Vite frontend only                            |
| `npm run build`       | Build frontend production bundle to `frontend/dist` |

---

## Production Deployment

### Frontend (Vercel)
1. Import repository in Vercel with **Root Directory:** `frontend`.
2. Set environment variable:
   ```env
   VITE_API_URL=https://doclens-backend-wi6c.onrender.com/api
   ```
   *(Must include `/api` at the end. Never use `localhost` in production.)*
3. Deploy (or **Redeploy** after changing `VITE_API_URL`) — [frontend/vercel.json](frontend/vercel.json) handles SPA route rewrites automatically.

### Backend + ChromaDB (Render)
Use the included `render.yaml` / `docker/backend.Dockerfile` (repo-root build context) and configure:
- `NODE_ENV` — `production`
- `MONGODB_URI` — MongoDB Atlas connection string
- `GEMINI_API_KEY` — Google Gemini API key
- `GEMINI_MODEL` — `gemini-3.5-flash-lite`
- `JWT_SECRET` — Strong random secret (auto-generated via Blueprint)
- `CHROMA_URL` — `http://127.0.0.1:8000` (bundled ChromaDB)
- `CHROMA_PATH` — `/tmp/chroma`
- `FRONTEND_URL` — Exact Vercel production URL (comma-separated if multiple)

> **MongoDB Atlas Network Access (important for Render):** Render uses dynamic outbound IPs. In **MongoDB Atlas → Security → Network Access → Add IP Address**, allow **`0.0.0.0/0`** so Render can connect to your cluster.
>
> **Persistent vectors:** On Render Starter+, attach a persistent disk mounted at `/tmp/chroma`, or point `CHROMA_URL` to a dedicated hosted ChromaDB service.

Verify deployment at `https://doclens-backend-wi6c.onrender.com/api/health` — confirm `"database": "connected"`, `"chroma": "connected"`, and `"geminiConfigured": true`.

---

## Credits

**Built by Deepak Kumar Gupta**  
© Deepak Kumar Gupta. All rights reserved.

*(Based on the open-source DoChat MERN RAG architecture.)*
