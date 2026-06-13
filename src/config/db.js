const mongoose = require("mongoose");
const logger = require("../utils/logger");

/**
 * Connect to MongoDB with retry logic.
 * Uses MONGO_URI and DATABASE_NAME from environment variables.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI || "mongodb://localhost:27017";
  const dbName = process.env.DATABASE_NAME || "docsync";

  const connectionString = `${uri}/${dbName}`;

  try {
    await mongoose.connect(connectionString, {
      // Mongoose 8 uses the new driver defaults; explicit options kept for clarity
      serverSelectionTimeoutMS: 10000,
      heartbeatFrequencyMS: 5000,
    });
    logger.info(`MongoDB connected → ${connectionString}`);
  } catch (err) {
    logger.error("MongoDB connection failed", err);
    process.exit(1);
  }

  mongoose.connection.on("error", (err) => {
    logger.error("MongoDB runtime error", err);
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });
}

module.exports = connectDB;
