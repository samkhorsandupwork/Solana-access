/**
 * One-off script: creates the MintState PDA and mints the initial supply to
 * the deployer (the wallet in OWNER_SECRET_KEY). Run this once per cluster,
 * after `anchor deploy`, before hitting the backend's /mint, /burn, /balance
 * endpoints.
 *
 * Usage:
 *   npm run initialize
 *   npm run initialize -- --name TestToken --symbol STT --supply 1000
 */
require("dotenv").config();
const anchor = require("@coral-xyz/anchor");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const bs58 = require("bs58");
const config = require("../src/config");
const { MINT_STATE_SEED, BALANCE_SEED } = require("../src/constants");
const idl = require("../src/idl.json");

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag, fallback) => {
    const i = args.indexOf(flag);
    return i === -1 ? fallback : args[i + 1];
  };
  return {
    name: get("--name", "TestToken"),
    symbol: get("--symbol", "STT"),
    supply: Number(get("--supply", "1000")),
  };
}

async function main() {
  const { name, symbol, supply } = parseArgs();

  const programId = new PublicKey(config.programId);
  const connection = new Connection(config.rpcUrl, "confirmed");
  const ownerKeypair = Keypair.fromSecretKey(bs58.decode(config.ownerSecretKey));
  const wallet = new anchor.Wallet(ownerKeypair);
  const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
  const program = new anchor.Program({ ...idl, address: programId.toBase58() }, provider);

  const [mintStatePda] = PublicKey.findProgramAddressSync([MINT_STATE_SEED], programId);
  const [ownerBalancePda] = PublicKey.findProgramAddressSync(
    [BALANCE_SEED, mintStatePda.toBuffer(), ownerKeypair.publicKey.toBuffer()],
    programId
  );

  const existing = await connection.getAccountInfo(mintStatePda);
  if (existing) {
    console.log(`Already initialized. MintState: ${mintStatePda.toBase58()}`);
    process.exit(0);
  }

  console.log(`Initializing ${name} (${symbol}), initial supply ${supply}...`);
  console.log(`Owner:      ${ownerKeypair.publicKey.toBase58()}`);
  console.log(`MintState:  ${mintStatePda.toBase58()}`);

  const txSig = await program.methods
    .initialize(name, symbol, new anchor.BN(supply))
    .accounts({
      mintState: mintStatePda,
      ownerBalance: ownerBalancePda,
      owner: ownerKeypair.publicKey,
      systemProgram: anchor.web3.SystemProgram.programId,
    })
    .rpc();

  console.log(`Done. Transaction: ${txSig}`);
}

main().catch((err) => {
  console.error("Initialization failed:", err.message || err);
  process.exit(1);
});
