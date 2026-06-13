/**
 * Convert a title string into a URL-friendly slug.
 *
 * Rules:
 *  - Lower-cased
 *  - Non-alphanumeric characters replaced with hyphens
 *  - Consecutive hyphens collapsed
 *  - Leading / trailing hyphens stripped
 *
 * @param {string} text
 * @returns {string}
 */
function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-") // replace non-alphanum with hyphen
    .replace(/-+/g, "-")          // collapse consecutive hyphens
    .replace(/^-|-$/g, "");       // strip leading/trailing hyphens
}

module.exports = slugify;
