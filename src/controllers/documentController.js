const Document = require("../models/Document");
const slugify = require("../utils/slugify");
const { computeDiff } = require("../services/diffService");
const { lazyMigrateAuthor } = require("../services/migrationService");

// ─────────────────────────────────────────────────────────
// POST /api/documents
// ─────────────────────────────────────────────────────────
exports.createDocument = async (req, res, next) => {
  try {
    const { title, content, tags, authorName, authorEmail } = req.body;

    const slug = slugify(title);
    const wordCount = (content || "").split(/\s+/).filter(Boolean).length;
    const authorId = `user_${Date.now()}`; // auto-generated id

    const doc = await Document.create({
      slug,
      title,
      content: content || "",
      version: 1,
      tags: tags || [],
      metadata: {
        author: {
          id: authorId,
          name: authorName,
          email: authorEmail || null,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
        wordCount,
      },
      revision_history: [
        {
          version: 1,
          updatedAt: new Date(),
          authorId,
          contentDiff: "Initial version",
        },
      ],
    });

    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────
// GET /api/documents/:slug
// ─────────────────────────────────────────────────────────
exports.getDocument = async (req, res, next) => {
  try {
    const doc = await Document.findOne({ slug: req.params.slug }).lean();

    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }

    // Lazy migration: transform legacy string author → object (read-only)
    const migrated = lazyMigrateAuthor(doc);

    res.json(migrated);
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────
// PUT /api/documents/:slug   (Optimistic Concurrency Control)
// ─────────────────────────────────────────────────────────
/**
 * OCC update flow:
 *
 * 1. Client sends { title, content, version } where `version` is the
 *    version they read before editing.
 * 2. We attempt an atomic findOneAndUpdate that matches BOTH the slug
 *    AND the expected version number.
 * 3. If the document's current version differs from what the client
 *    sent, the query matches nothing → we know another writer incremented
 *    the version in the meantime → return 409 Conflict with the latest doc.
 * 4. The update atomically:
 *      - $set  the new title, content, tags, metadata, etc.
 *      - $inc  version by 1
 *      - $push a new revision and $slice to keep only the last 20
 *
 * This guarantees no lost updates without pessimistic locking.
 */
exports.updateDocument = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { title, content, tags, version: clientVersion } = req.body;

    if (clientVersion == null) {
      return res
        .status(400)
        .json({ error: "`version` is required for optimistic concurrency" });
    }

    // Fetch current doc to compute diff
    const current = await Document.findOne({ slug }).lean();
    if (!current) {
      return res.status(404).json({ error: "Document not found" });
    }

    const diff = computeDiff(current.content, content || current.content);
    const wordCount = (content || current.content).split(/\s+/).filter(Boolean).length;

    // Atomic OCC update – version acts as the optimistic lock
    const updated = await Document.findOneAndUpdate(
      { slug, version: clientVersion }, // ← OCC guard
      {
        $set: {
          title: title || current.title,
          content: content != null ? content : current.content,
          tags: tags || current.tags,
          "metadata.updatedAt": new Date(),
          "metadata.wordCount": wordCount,
        },
        $inc: { version: 1 },
        $push: {
          revision_history: {
            $each: [
              {
                version: clientVersion + 1,
                updatedAt: new Date(),
                authorId: current.metadata?.author?.id || null,
                contentDiff: diff,
              },
            ],
            $slice: -20, // keep only the latest 20 revisions
          },
        },
      },
      { new: true, lean: true }
    );

    // If `updated` is null, the version didn't match → conflict
    if (!updated) {
      const latest = await Document.findOne({ slug }).lean();
      return res.status(409).json({
        error: "Version conflict – document was modified by another user",
        latestDocument: lazyMigrateAuthor(latest),
      });
    }

    res.json(lazyMigrateAuthor(updated));
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────
// DELETE /api/documents/:slug
// ─────────────────────────────────────────────────────────
exports.deleteDocument = async (req, res, next) => {
  try {
    const result = await Document.findOneAndDelete({ slug: req.params.slug });

    if (!result) {
      return res.status(404).json({ error: "Document not found" });
    }

    res.status(204).end();
  } catch (err) {
    next(err);
  }
};
