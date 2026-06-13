const mongoose = require("mongoose");

// ── Revision sub-schema ────────────────────────────────────
const revisionSchema = new mongoose.Schema(
  {
    version: { type: Number, required: true },
    updatedAt: { type: Date, default: Date.now },
    authorId: { type: String, default: null },
    contentDiff: { type: String, default: "" },
  },
  { _id: false }
);

// ── Main Document schema ───────────────────────────────────
const documentSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      default: "",
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    tags: {
      type: [String],
      default: [],
    },
    // `metadata.author` is intentionally Mixed so legacy string values
    // can coexist with the new { id, name, email } object shape.
    metadata: {
      author: { type: mongoose.Schema.Types.Mixed },
      createdAt: { type: Date, default: Date.now },
      updatedAt: { type: Date, default: Date.now },
      wordCount: { type: Number, default: 0 },
    },
    revision_history: {
      type: [revisionSchema],
      default: [],
    },
  },
  {
    timestamps: false, // we manage createdAt/updatedAt inside metadata
    versionKey: false, // we handle versioning manually via `version` field
  }
);

// ── Indexes ────────────────────────────────────────────────
// Full-text index on title + content for search
documentSchema.index({ title: "text", content: "text" });

module.exports = mongoose.model("Document", documentSchema, "documents");
