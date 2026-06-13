const Document = require("../models/Document");

// ─────────────────────────────────────────────────────────
// GET /api/analytics/most-edited
// ─────────────────────────────────────────────────────────
/**
 * Returns the top 10 most-edited documents, ranked by the size of
 * their revision_history array.
 */
exports.mostEdited = async (_req, res, next) => {
  try {
    const results = await Document.aggregate([
      {
        $project: {
          slug: 1,
          title: 1,
          editCount: { $size: "$revision_history" },
        },
      },
      { $sort: { editCount: -1 } },
      { $limit: 10 },
    ]);

    res.json(results);
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────
// GET /api/analytics/tag-cooccurrence
// ─────────────────────────────────────────────────────────
/**
 * Aggregation pipeline that computes tag co-occurrence counts.
 *
 * Strategy:
 *  1. Filter docs with ≥ 2 tags
 *  2. $unwind tags into individual rows
 *  3. $group by document to collect sorted tag arrays
 *  4. Generate all unique pairs via $reduce + $map
 *  5. $unwind pairs → $group by pair → count
 *  6. Sort descending by count
 */
exports.tagCooccurrence = async (_req, res, next) => {
  try {
    const results = await Document.aggregate([
      // Only consider documents with at least 2 tags
      { $match: { "tags.1": { $exists: true } } },

      // Sort tags per document so pairs are canonical (a < b)
      {
        $project: {
          sortedTags: {
            $sortArray: { input: "$tags", sortBy: 1 },
          },
        },
      },

      // Generate all unique pairs [i, j] where i < j
      {
        $project: {
          pairs: {
            $reduce: {
              input: { $range: [0, { $subtract: [{ $size: "$sortedTags" }, 1] }] },
              initialValue: [],
              in: {
                $concatArrays: [
                  "$$value",
                  {
                    $map: {
                      input: {
                        $range: [{ $add: ["$$this", 1] }, { $size: "$sortedTags" }],
                      },
                      as: "j",
                      in: [
                        { $arrayElemAt: ["$sortedTags", "$$this"] },
                        { $arrayElemAt: ["$sortedTags", "$$j"] },
                      ],
                    },
                  },
                ],
              },
            },
          },
        },
      },

      { $unwind: "$pairs" },

      {
        $group: {
          _id: "$pairs",
          count: { $sum: 1 },
        },
      },

      { $sort: { count: -1 } },
      { $limit: 20 },

      {
        $project: {
          _id: 0,
          tags: "$_id",
          count: 1,
        },
      },
    ]);

    res.json(results);
  } catch (err) {
    next(err);
  }
};
