/**
 * Diff Service
 *
 * Computes a simple textual diff summary between two content strings.
 * Used when recording revision history entries.
 */

/**
 * Produce a human-readable diff summary.
 * For a production system you'd use a real diff algorithm (e.g. Myers),
 * but for revision history recording we store a compact summary.
 *
 * @param {string} oldContent
 * @param {string} newContent
 * @returns {string} diff description
 */
function computeDiff(oldContent, newContent) {
  if (!oldContent) return "Initial version";

  const oldLines = (oldContent || "").split("\n");
  const newLines = (newContent || "").split("\n");

  let added = 0;
  let removed = 0;

  // Simple line-level comparison using sets
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);

  for (const line of newLines) {
    if (!oldSet.has(line)) added++;
  }
  for (const line of oldLines) {
    if (!newSet.has(line)) removed++;
  }

  if (added === 0 && removed === 0) return "No content changes";

  const parts = [];
  if (added > 0) parts.push(`+${added} lines`);
  if (removed > 0) parts.push(`-${removed} lines`);
  return parts.join(", ");
}

module.exports = { computeDiff };
