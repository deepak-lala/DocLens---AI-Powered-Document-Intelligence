import { Router } from "express";
import multer from "multer";
import path from "path";
import mongoose from "mongoose";
import { authMiddleware } from "../services/authService.js";
import {
  processDocument,
  listDocuments,
  deleteDocument,
} from "../services/documentService.js";

const router = Router();

const MIME_TO_EXT = {
  "application/pdf": ".pdf",
  "text/plain": ".txt",
  "text/markdown": ".md",
  "text/x-markdown": ".md",
};

const EXT_TO_MIME = {
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const safeExt = MIME_TO_EXT[file.mimetype] || EXT_TO_MIME[path.extname(file.originalname || "").toLowerCase()] || "";
    cb(null, unique + safeExt);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "text/plain",
      "text/markdown",
      "text/x-markdown",
    ];
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (allowed.includes(file.mimetype)) {
      if (file.mimetype === "text/x-markdown") file.mimetype = "text/markdown";
      cb(null, true);
    } else if (ext in EXT_TO_MIME && (!file.mimetype || file.mimetype === "application/octet-stream")) {
      // Windows browsers frequently send .md files as application/octet-stream
      file.mimetype = EXT_TO_MIME[ext];
      cb(null, true);
    } else {
      const err = new Error("Only PDF, TXT, and Markdown files are allowed");
      err.status = 400;
      cb(err);
    }
  },
});

router.use(authMiddleware);

router.get("/documents", async (req, res) => {
  try {
    const documents = await listDocuments(req.user.id);
    res.json(documents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/documents/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    const doc = await processDocument(req.file, req.user.id);
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/documents/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid document ID" });
    }
    const doc = await deleteDocument(req.params.id, req.user.id);
    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }
    res.json({ message: "Document deleted", id: doc._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
