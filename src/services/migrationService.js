/**
 * Migration Service
 *
 * Provides lazy (on-read) migration for the author schema change.
 *
 * Old schema:   metadata.author = "Author Name"   (string)
 * New schema:   metadata.author = { id, name, email }  (object)
 *
 * The lazy migration transforms the response without touching the DB,
 * so reads are non-destructive. The batch migration script handles
 * the permanent data fix.
 */

/**
 * If a document's metadata.author is a plain string, transform it
 * into the new object shape for the API response.
 *
 * @param {Object} doc – a plain JS object (use .toObject() first)
 * @returns {Object}  the same object, possibly mutated
 */
function lazyMigrateAuthor(doc) {
  if (!doc || !doc.metadata) return doc;

  if (typeof doc.metadata.author === "string") {
    doc.metadata.author = {
      id: null,
      name: doc.metadata.author,
      email: null,
    };
  }

  return doc;
}

module.exports = { lazyMigrateAuthor };
