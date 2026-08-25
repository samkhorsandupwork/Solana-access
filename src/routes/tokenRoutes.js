const express = require("express");
const { mint, burn, getBalance, getTokenInfo } = require("../controllers/tokenController");
const { asyncHandler } = require("../middlewares/asyncHandler");

const router = express.Router();

// POST /mint  { "to": "<address>", "amount": 50 }
router.post("/mint", asyncHandler(mint));

// POST /burn  { "amount": 20 }
router.post("/burn", asyncHandler(burn));

// GET /balance/:address
router.get("/balance/:address", asyncHandler(getBalance));

// GET /token  (bonus: name/symbol/totalSupply/owner, not in the original spec
// but useful for confirming you're pointed at the right contract)
router.get("/token", asyncHandler(getTokenInfo));

module.exports = router;
