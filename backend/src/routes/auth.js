import { Router } from "express";
import mongoose from "mongoose";
import {
  registerUser,
  loginUser,
  getUserById,
  authMiddleware,
} from "../services/authService.js";
import ChatHistory from "../models/ChatHistory.js";
import Document from "../models/Document.js";

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }
    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }
    const result = await registerUser({
      name: name.trim(),
      email: email.trim(),
      password,
    });
    res.status(201).json(result);
  } catch (err) {
    const status = err.status || (err.code === 11000 ? 409 : 400);
    const message =
      err.code === 11000 ? "Email already registered" : err.message || "Registration failed";
    res.status(status).json({ error: message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const result = await loginUser({ email: email.trim(), password });
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await getUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/chat-history", authMiddleware, async (req, res) => {
  try {
    const { documentId } = req.query;
    if (!documentId) {
      return res.status(400).json({ error: "documentId is required" });
    }
    if (!mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({ error: "Invalid documentId" });
    }

    const doc = await Document.findOne({ _id: documentId, userId: req.user.id });
    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }

    const history = await ChatHistory.find({ userId: req.user.id, documentId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
