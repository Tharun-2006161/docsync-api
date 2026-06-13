/**
 * Background Migration Script – Author Schema
 *
 * Migrates documents from the legacy string-based author field:
 *   { metadata: { author: "John Doe" } }
 *
 * to the new structured object format:
 *   { metadata: { author: { id: null, name: "John Doe", email: null } } }
 *
 * Features:
 *   - Processes in batches of 1 000 using bulkWrite() for efficiency
 *   - Progress logging with counts
 *   - Idempotent – safe to run multiple times
 *
 * Usage:
 *   node scripts/migrate_author_schema.js
 */

require("dotenv").config();
const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017";
const DB_NAME = process.env.DATABASE_NAME || "docsync";
const BATCH_SIZE = 1000;

async function migrate() {
  const connectionString = `${MONGO_URI}/${DB_NAME}`;
  console.log(`Connecting to ${connectionString} …`);
  await mongoose.connect(connectionString);

  const collection = mongoose.connection.db.collection("documents");

  // Find all documents where metadata.author is a string
  const totalLegacy = await collection.countDocuments({
    "metadata.author": { $type: "string" },
  });

  if (totalLegacy === 0) {
    console.log("No legacy author documents found. Migration complete.");
    await mongoose.disconnect();
    return;
  }

  console.log(`Found ${totalLegacy} documents with legacy author schema.`);

  let processed = 0;

  while (true) {
    // Fetch a batch of legacy docs
    const batch = await collection
      .find({ "metadata.author": { $type: "string" } })
      .limit(BATCH_SIZE)
      .toArray();

    if (batch.length === 0) break;

    // Build bulkWrite operations
    const operations = batch.map((doc) => ({
      updateOne: {
        filter: { _id: doc._id },
        update: {
          $set: {
            "metadata.author": {
              id: null,
              name: doc.metadata.author, // preserve original name
              email: null,
            },
          },
        },
      },
    }));

    const result = await collection.bulkWrite(operations, { ordered: false });
    processed += result.modifiedCount;

    console.log(
      `  Batch processed: ${result.modifiedCount} modified | ` +
        `Progress: ${processed} / ${totalLegacy}`
    );
  }

  console.log(`\nMigration complete. Total migrated: ${processed}`);
  await mongoose.disconnect();
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
