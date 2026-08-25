// Must exactly match the seeds used in program/programs/test_token/src/lib.rs
const MINT_STATE_SEED = Buffer.from("mint_state");
const BALANCE_SEED = Buffer.from("balance");

module.exports = { MINT_STATE_SEED, BALANCE_SEED };
