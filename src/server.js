require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");
const { seedIfEmpty } = require("./services/seedService");
const logger = require("./utils/logger");

const PORT = process.env.PORT || 5000;

async function start() {
  // 1. Connect to MongoDB
  await connectDB();

  // 2. Seed data if collection is empty
  await seedIfEmpty();

  // 3. Start HTTP server
  app.listen(PORT, () => {
    logger.info(`DocSync API listening on port ${PORT}`);
  });
}

start().catch((err) => {
  logger.error("Failed to start server", err);
  process.exit(1);
});
