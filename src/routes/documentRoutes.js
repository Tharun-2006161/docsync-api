const express = require("express");
const { body } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const ctrl = require("../controllers/documentController");

const router = express.Router();

// POST /api/documents – create a new document
router.post(
  "/",
  [
    body("title").notEmpty().withMessage("title is required"),
    body("content").optional().isString(),
    body("tags").optional().isArray(),
    body("authorName").notEmpty().withMessage("authorName is required"),
    body("authorEmail").optional().isEmail().withMessage("invalid email"),
  ],
  validateRequest,
  ctrl.createDocument
);

// GET /api/documents/:slug – retrieve a document
router.get("/:slug", ctrl.getDocument);

// PUT /api/documents/:slug – OCC update
router.put(
  "/:slug",
  [
    body("version")
      .isInt({ min: 1 })
      .withMessage("version (integer ≥ 1) is required"),
  ],
  validateRequest,
  ctrl.updateDocument
);

// DELETE /api/documents/:slug – delete a document
router.delete("/:slug", ctrl.deleteDocument);

module.exports = router;
