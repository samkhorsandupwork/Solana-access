const { PublicKey } = require("@solana/web3.js");
const { ApiError } = require("./ApiError");

function parsePubkey(value, fieldName) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ApiError(400, `"${fieldName}" is required and must be a string`);
  }
  try {
    return new PublicKey(value);
  } catch (err) {
    throw new ApiError(400, `"${fieldName}" is not a valid Solana address: ${value}`);
  }
}

function parseAmount(value, fieldName = "amount") {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) {
    throw new ApiError(400, `"${fieldName}" must be a positive integer`);
  }
  return num;
}

module.exports = { parsePubkey, parseAmount };
