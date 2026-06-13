const express = require("express");
const morgan = require("morgan");

const documentRoutes = require("./routes/documentRoutes");
const searchRoutes = require("./routes/searchRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const errorHandler = require("./middleware/errorHandler");

const app = express();

// ── Global middleware ──────────────────────────────────────
app.use(express.json({ limit: "5mb" }));
app.use(morgan("dev"));

// ── Health check ───────────────────────────────────────────
app.get("/health", (_req, res) => res.json({ status: "ok" }));

// ── Routes ─────────────────────────────────────────────────
app.use("/api/documents", documentRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/analytics", analyticsRoutes);

// ── 404 fallback ───────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ── Centralized error handler ──────────────────────────────
app.use(errorHandler);

module.exports = app;
