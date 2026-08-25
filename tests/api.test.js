const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

// These tests intentionally only exercise input validation (checked before
// any Solana RPC call is made), so they run offline and deterministically
// regardless of whether a real contract is deployed. End-to-end behavior
// against a live/localnet program is covered by program/tests/test_token.ts.

process.env.PROGRAM_ID = process.env.PROGRAM_ID || "3FeUuCtVQ6NzHifvJtEJvmgQPg6GgB1zcSPfv9sGSv96";
process.env.OWNER_SECRET_KEY =
  process.env.OWNER_SECRET_KEY ||
  "5A5CrGH4wav4uNNowpFHLFrVLCNgx3tVfynzJcJiUjUDLtXnfEnDnBfjG4VDcsan6pDPTWSJjPyXkUa4W3YvkJrh";

const { createApp } = require("../src/app");
const app = createApp();

test("GET /health returns ok", async () => {
  const res = await request(app).get("/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "ok");
});

test("POST /mint rejects an invalid 'to' address", async () => {
  const res = await request(app).post("/mint").send({ to: "not-a-real-address", amount: 50 });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /not a valid Solana address/);
});

test("POST /mint rejects a missing amount", async () => {
  const kp = "7yJuGXfGxywk2BLmLxvTarpKgYrFP1AQErWpre8ADC9b";
  const res = await request(app).post("/mint").send({ to: kp });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /positive integer/);
});

test("POST /burn rejects a non-integer amount", async () => {
  const res = await request(app).post("/burn").send({ amount: 1.5 });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /positive integer/);
});

test("GET /balance/:address rejects an invalid address", async () => {
  const res = await request(app).get("/balance/not-a-real-address");
  assert.equal(res.status, 400);
  assert.match(res.body.error, /not a valid Solana address/);
});

test("POST /burn rejects malformed JSON body", async () => {
  const res = await request(app)
    .post("/burn")
    .set("Content-Type", "application/json")
    .send("{amount:20}");
  assert.equal(res.status, 400);
  assert.match(res.body.error, /valid JSON/);
});
