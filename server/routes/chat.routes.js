// server/routes/chat.routes.js
import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { fileURLToPath } from "url";
import { auth } from "../middleware/auth.js";
import User from "../models/User.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import { emitChatMessage, emitNotification, roomKey } from "../socket.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

/* ---------- Multer setup for voice uploads ---------- */
const uploadDir = path.join(__dirname, "..", "uploads", "voice");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname || ".webm") || ".webm";
    const name = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, name);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_, file, cb) => {
    const ok = (file.mimetype || "").startsWith("audio/");
    cb(ok ? null : new Error("Only audio files allowed"), ok);
  }
});

/* ---------- Peers ---------- */
router.get("/peers", auth, async (req, res, next) => {
  try {
    const filter = req.user.role === "learner"
      ? { "profile.role": "tutor" }
      : { "profile.role": "learner" };

    const peers = await User.find(filter)
      .select("name email profile.role")
      .limit(200)
      .lean();

    res.json(peers);
  } catch (e) { next(e); }
});

/* ---------- History ---------- */
router.get("/history/:peerId", auth, async (req, res, next) => {
  try {
    const peerId = String(req.params.peerId);
    const rk = roomKey(req.user.id, peerId);
    const limit = Math.min(Number(req.query.limit || 50), 200);

    const docs = await Message.find({ roomKey: rk })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const normalized = docs.reverse().map(d => ({
      _id: String(d._id),
      roomKey: d.roomKey,
      from: String(d.from),
      to: String(d.to),
      type: d.type || 'text',
      text: d.text || null,
      audioUrl: d.audioUrl || null,
      audioMime: d.audioMime || null,
      durationMs: d.durationMs || null,
      createdAt: d.createdAt,
      readAt: d.readAt || null,
    }));

    res.json(normalized);
  } catch (e) { next(e); }
});

/* ---------- Send text ---------- */
router.post("/send", auth, async (req, res, next) => {
  try {
    const { to: recipientId, text } = req.body || {};
    const trimmed = String(text || "").trim();

    if (!recipientId) return res.status(400).json({ message: "Field 'to' is required" });
    if (!trimmed)     return res.status(400).json({ message: "Message 'text' is required" });

    const rk = roomKey(req.user.id, String(recipientId));
    const msg = await Message.create({
      roomKey: rk,
      from: req.user.id,
      to: recipientId,
      type: 'text',
      text: trimmed
    });

    const lean = msg.toObject();
    const payload = {
      _id: String(lean._id),
      from: String(lean.from),
      to: String(lean.to),
      type: 'text',
      text: lean.text,
      createdAt: lean.createdAt
    };

    // ✅ Persist a notification with required `message`
    const notifTitle = `New message from ${req.user.name || 'User'}`;
    const notifBody  = trimmed.slice(0, 140);
    const notif = await Notification.create({
      user: recipientId,
      type: 'chat',
      message: notifBody,                 // REQUIRED by your schema
      title: notifTitle,                  // optional, keep for UI
      body: notifBody,                    // optional, keep for UI
      meta: { from: req.user.id, to: recipientId, messageId: msg._id },
    });

    // ✅ Real-time emits
    emitChatMessage(req.user.id, String(recipientId), payload);
    emitNotification(String(recipientId), {
      _id: String(notif._id),
      type: 'chat',
      message: notifBody,
      title: notifTitle,
      body: notifBody,
      meta: { from: String(req.user.id), messageId: String(msg._id) },
      createdAt: notif.createdAt,
    });

    res.status(201).json(payload);
  } catch (e) { next(e); }
});

/* ---------- Send audio ---------- */
router.post("/send-audio", auth, upload.single("audio"), async (req, res, next) => {
  try {
    const { to: recipientId, durationMs } = req.body || {};
    if (!recipientId) return res.status(400).json({ message: "Field 'to' is required" });
    if (!req.file)    return res.status(400).json({ message: "Missing audio file 'audio'" });

    const fileRel = `/uploads/voice/${req.file.filename}`;
    const rk = roomKey(req.user.id, String(recipientId));

    const msg = await Message.create({
      roomKey: rk,
      from: req.user.id,
      to: recipientId,
      type: 'audio',
      audioUrl: fileRel,
      audioMime: req.file.mimetype || 'audio/webm',
      durationMs: durationMs ? Number(durationMs) : undefined
    });

    const lean = msg.toObject();
    const payload = {
      _id: String(lean._id),
      from: String(lean.from),
      to: String(lean.to),
      type: 'audio',
      audioUrl: lean.audioUrl,
      audioMime: lean.audioMime,
      durationMs: lean.durationMs || null,
      createdAt: lean.createdAt
    };

    // ✅ Persist notification for audio message with required `message`
    const notifTitle = `New voice message from ${req.user.name || 'User'}`;
    const notifMsg   = 'Tap to listen';
    const notif = await Notification.create({
      user: recipientId,
      type: 'chat',
      message: notifMsg,                  // REQUIRED by your schema
      title: notifTitle,                  // optional
      body: notifMsg,                     // optional
      meta: { from: req.user.id, to: recipientId, messageId: msg._id },
    });

    // ✅ Real-time emits
    emitChatMessage(req.user.id, String(recipientId), payload);
    emitNotification(String(recipientId), {
      _id: String(notif._id),
      type: 'chat',
      message: notifMsg,
      title: notifTitle,
      body: notifMsg,
      meta: { from: String(req.user.id), messageId: String(msg._id) },
      createdAt: notif.createdAt,
    });

    res.status(201).json(payload);
  } catch (e) { next(e); }
});

export default router;
