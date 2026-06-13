const logger = require("../utils/logger");

/**
 * Central error-handling middleware.
 * Must be registered AFTER all routes (4-argument signature tells Express
 * this is an error handler).
 */
function errorHandler(err, _req, res, _next) {
  logger.error(err.message, err);

  // Mongoose validation errors → 400
  if (err.name === "ValidationError") {
    return res.status(400).json({
      error: "Validation Error",
      details: Object.values(err.errors).map((e) => e.message),
    });
  }

  // Mongoose duplicate key → 409
  if (err.code === 11000) {
    return res.status(409).json({
      error: "Duplicate Key",
      details: err.keyValue,
    });
  }

  // Default → 500
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
  });
}

module.exports = errorHandler;
