const anchor = require("@coral-xyz/anchor");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const bs58 = require("bs58");
const config = require("../config");
const { MINT_STATE_SEED, BALANCE_SEED } = require("../constants");
const { ApiError } = require("../utils/ApiError");
const idl = require("../idl.json");

let cached = null;

function loadOwnerKeypair() {
  try {
    const secretKeyBytes = bs58.decode(config.ownerSecretKey);
    return Keypair.fromSecretKey(secretKeyBytes);
  } catch (err) {
    throw new ApiError(
      500,
      `OWNER_SECRET_KEY in .env is not a valid base58-encoded secret key: ${err.message}`
    );
  }
}

/**
 * Lazily builds (and caches) the Connection/Provider/Program bundle.
 * Kept separate from tokenService so it can be mocked/reset in tests.
 */
function getContext() {
  if (cached) return cached;

  let programId;
  try {
    programId = new PublicKey(config.programId);
  } catch (err) {
    throw new ApiError(
      400,
      `PROGRAM_ID in .env ("${config.programId}") is not a valid Solana address.`
    );
  }

  const connection = new Connection(config.rpcUrl, "confirmed");
  const ownerKeypair = loadOwnerKeypair();
  const wallet = new anchor.Wallet(ownerKeypair);
  const provider = new anchor.AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });

  const idlWithAddress = { ...idl, address: programId.toBase58() };
  const program = new anchor.Program(idlWithAddress, provider);

  const [mintStatePda] = PublicKey.findProgramAddressSync([MINT_STATE_SEED], programId);

  cached = { connection, programId, ownerKeypair, provider, program, mintStatePda };
  return cached;
}

function balancePda(programId, mintStatePda, owner) {
  const [pda] = PublicKey.findProgramAddressSync(
    [BALANCE_SEED, mintStatePda.toBuffer(), owner.toBuffer()],
    programId
  );
  return pda;
}

/** Test/CLI helper: drop the cached context so a new one is built next call. */
function resetContext() {
  cached = null;
}

module.exports = { getContext, balancePda, resetContext };
