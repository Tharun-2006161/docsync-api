const express = require("express");
const ctrl = require("../controllers/searchController");

const router = express.Router();

// GET /api/search?q=query&tags=tag1,tag2
router.get("/", ctrl.search);

module.exports = router;
