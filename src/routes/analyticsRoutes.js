const express = require("express");
const ctrl = require("../controllers/analyticsController");

const router = express.Router();

// GET /api/analytics/most-edited
router.get("/most-edited", ctrl.mostEdited);

// GET /api/analytics/tag-cooccurrence
router.get("/tag-cooccurrence", ctrl.tagCooccurrence);

module.exports = router;
