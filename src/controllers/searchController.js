const Document = require("../models/Document");
const { lazyMigrateAuthor } = require("../services/migrationService");

// ─────────────────────────────────────────────────────────
// GET /api/search?q=query&tags=tag1,tag2
// ─────────────────────────────────────────────────────────
/**
 * Full-text search using MongoDB $text index.
 *
 * Query params:
 *   q    – search query (required)
 *   tags – comma-separated tag list (optional); all tags must match ($all)
 *
 * Results are sorted by textScore descending (most relevant first).
 */
exports.search = async (req, res, next) => {
  try {
    const { q, tags } = req.query;

    if (!q || !q.trim()) {
      return res.status(400).json({ error: "Query parameter `q` is required" });
    }

    const filter = { $text: { $search: q } };

    // If tags provided, require ALL of them
    if (tags) {
      const tagList = tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      if (tagList.length > 0) {
        filter.tags = { $all: tagList };
      }
    }

    const results = await Document.find(filter, {
      score: { $meta: "textScore" },
    })
      .sort({ score: { $meta: "textScore" } })
      .limit(50)
      .lean();

    // Apply lazy migration to every result
    const migrated = results.map(lazyMigrateAuthor);

    res.json(migrated);
  } catch (err) {
    next(err);
  }
};
