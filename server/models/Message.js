// server/models/Message.js
import mongoose from "mongoose";

const schema = new mongoose.Schema({
  roomKey: { type: String, index: true, required: true },
  from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

  // NEW: message kind
  type: { type: String, enum: ['text', 'audio'], default: 'text' },

  // For text
  text: { type: String, trim: true },

  // For audio
  audioUrl: { type: String, trim: true },     // e.g. /uploads/voice/<file>.webm
  audioMime: { type: String, trim: true },    // e.g. audio/webm
  durationMs: { type: Number },               // optional: client-provided duration

  readAt: { type: Date }
}, { timestamps: true });

export default mongoose.model("Message", schema);
