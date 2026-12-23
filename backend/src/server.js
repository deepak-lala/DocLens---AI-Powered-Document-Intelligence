import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { ensureUploadDir } from "./services/documentService.js";
import { checkChromaConnection } from "./services/chromaService.js";
import authRoutes from "./routes/auth.js";
import documentRoutes from "./routes/documents.js";
import chatRoutes from "./routes/chat.js";

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const HOST = "0.0.0.0";
const isProd = process.env.NODE_ENV === "production";

const serviceStatus = {
  database: "connecting",
  chroma: "checking",
  lastDbError: null,
};

app.disable("x-powered-by");

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  const readyState = mongoose.connection.readyState;
  const dbState =
    readyState === 1
      ? "connected"
      : readyState === 2
        ? "connecting"
        : "disconnected";

  res.status(200).json({
    status: "ok",
    service: "doclens-api",
    database: dbState,
    chroma: serviceStatus.chroma,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    ...(serviceStatus.lastDbError && dbState !== "connected"
      ? { databaseError: serviceStatus.lastDbError }
      : {}),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api", documentRoutes);
app.use("/api", chatRoutes);

app.use("/api/*", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File exceeds the 10 MB upload limit" });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err?.status && err.status >= 400 && err.status < 600) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: err.message || "Internal server error" });
});

let dbRetryTimer = null;

async function tryConnectDB() {
  if (mongoose.connection.readyState === 1) {
    serviceStatus.database = "connected";
    serviceStatus.lastDbError = null;
    if (dbRetryTimer) {
      clearInterval(dbRetryTimer);
      dbRetryTimer = null;
    }
    return true;
  }

  try {
    await connectDB();
    serviceStatus.database = "connected";
    serviceStatus.lastDbError = null;
    if (dbRetryTimer) {
      clearInterval(dbRetryTimer);
      dbRetryTimer = null;
    }
    return true;
  } catch (err) {
    serviceStatus.database = "disconnected";
    serviceStatus.lastDbError = err.message;
    console.error("Database initialization failed:", err.message || err);
    return false;
  }
}

async function initializeServices() {
  const connected = await tryConnectDB();
  if (!connected && process.env.MONGODB_URI?.trim() && !dbRetryTimer) {
    dbRetryTimer = setInterval(() => {
      tryConnectDB().catch(() => {});
    }, 30000);
    dbRetryTimer.unref?.();
  }

  const chromaOk = await checkChromaConnection();
  serviceStatus.chroma = chromaOk ? "connected" : "unreachable";
  if (!chromaOk) {
    console.warn(
      "WARNING: ChromaDB is not reachable yet. Document upload/search requires ChromaDB at CHROMA_URL."
    );
  } else {
    console.log("ChromaDB connected");
  }
}

async function start() {
  if (!process.env.JWT_SECRET?.trim()) {
    throw new Error(
      isProd
        ? "JWT_SECRET is missing. Set JWT_SECRET in your hosting dashboard environment variables and redeploy."
        : "JWT_SECRET is missing from backend/.env — add it and restart."
    );
  }
  if (!process.env.GEMINI_API_KEY?.trim()) {
    console.warn(
      isProd
        ? "WARNING: GEMINI_API_KEY is not configured in environment variables (Render Dashboard -> Environment). Auth and uploads will work, but AI Q&A will fail until it is set."
        : "WARNING: GEMINI_API_KEY is missing from backend/.env — auth and uploads will work, but AI Q&A will fail until it is set."
    );
  }

  await ensureUploadDir();

  // Bind Render's assigned PORT on 0.0.0.0 immediately so port scanning and
  // /api/health checks succeed without waiting on external DB/Chroma warm-up.
  const server = app.listen(PORT, HOST, () => {
    console.log(`DocLens API listening on http://${HOST}:${PORT}`);
  });

  server.on("error", (err) => {
    console.error("HTTP server error:", err.message || err);
    process.exit(1);
  });

  await initializeServices();
}

start().catch((err) => {
  console.error("Failed to start server:", err.message || err);
  process.exit(1);
});
