const test = require("node:test");
const assert = require("node:assert/strict");
const { Keypair } = require("@solana/web3.js");
const { parsePubkey, parseAmount } = require("../src/utils/validators");
const { ApiError } = require("../src/utils/ApiError");

test("parsePubkey accepts a valid base58 address", () => {
  const kp = Keypair.generate();
  const pubkey = parsePubkey(kp.publicKey.toBase58(), "to");
  assert.equal(pubkey.toBase58(), kp.publicKey.toBase58());
});

test("parsePubkey rejects garbage input", () => {
  assert.throws(() => parsePubkey("not-a-real-address", "to"), ApiError);
});

test("parsePubkey rejects missing input", () => {
  assert.throws(() => parsePubkey(undefined, "to"), ApiError);
});

test("parseAmount accepts a positive integer", () => {
  assert.equal(parseAmount(50), 50);
  assert.equal(parseAmount("50"), 50);
});

test("parseAmount rejects zero, negatives, and non-integers", () => {
  assert.throws(() => parseAmount(0), ApiError);
  assert.throws(() => parseAmount(-5), ApiError);
  assert.throws(() => parseAmount(1.5), ApiError);
  assert.throws(() => parseAmount("abc"), ApiError);
});
