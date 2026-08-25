const anchor = require("@coral-xyz/anchor");
const config = require("../config");
const { getContext, balancePda } = require("./solanaConnection");
const { parsePubkey, parseAmount } = require("../utils/validators");
const { ApiError } = require("../utils/ApiError");
const logger = require("../utils/logger");

/**
 * Confirms the configured program id actually points at a deployed,
 * executable program on the target cluster, and that the token has been
 * initialized (the MintState PDA exists). Called at the top of every
 * service function so a bad/undeployed contract address fails fast with a
 * clear, specific error instead of an opaque RPC exception bubbling up.
 */
async function ensureProgramIsUsable() {
  const { connection, programId, mintStatePda } = getContext();

  let accountInfo;
  try {
    accountInfo = await connection.getAccountInfo(programId);
  } catch (err) {
    throw new ApiError(502, `Could not reach Solana RPC at ${config.rpcUrl}: ${err.message}`);
  }

  if (!accountInfo) {
    throw new ApiError(
      400,
      `No account found at PROGRAM_ID ${programId.toBase58()} on this cluster. ` +
        `The contract address is wrong, or it hasn't been deployed to this cluster yet.`
    );
  }

  if (!accountInfo.executable) {
    throw new ApiError(
      400,
      `Account ${programId.toBase58()} exists but is not an executable program ` +
        `(it looks like a regular wallet/account address, not a deployed contract).`
    );
  }

  const mintStateInfo = await connection.getAccountInfo(mintStatePda);
  if (!mintStateInfo) {
    throw new ApiError(
      400,
      `The program is deployed, but TestToken has not been initialized yet ` +
        `(no MintState account found at ${mintStatePda.toBase58()}). ` +
        `Run "npm run initialize" first.`
    );
  }

  return getContext();
}

function translateProgramError(err) {
  if (err instanceof ApiError) return err;

  const anchorMessage = err && err.error && err.error.errorMessage;
  if (anchorMessage) {
    return new ApiError(400, anchorMessage);
  }

  logger.error(err);
  return new ApiError(500, `Unexpected error talking to the program: ${err.message}`);
}

async function mintTokens(toAddress, amount) {
  const to = parsePubkey(toAddress, "to");
  const parsedAmount = parseAmount(amount);
  const { program, programId, mintStatePda, ownerKeypair } = await ensureProgramIsUsable();
  const toBalance = balancePda(programId, mintStatePda, to);

  try {
    return await program.methods
      .mint(new anchor.BN(parsedAmount))
      .accounts({
        mintState: mintStatePda,
        owner: ownerKeypair.publicKey,
        to,
        toBalance,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();
  } catch (err) {
    throw translateProgramError(err);
  }
}

async function burnTokens(amount) {
  const parsedAmount = parseAmount(amount);
  const { program, programId, mintStatePda, ownerKeypair } = await ensureProgramIsUsable();
  const userBalance = balancePda(programId, mintStatePda, ownerKeypair.publicKey);

  try {
    return await program.methods
      .burn(new anchor.BN(parsedAmount))
      .accounts({
        mintState: mintStatePda,
        user: ownerKeypair.publicKey,
        userBalance,
        owner: ownerKeypair.publicKey,
      })
      .rpc();
  } catch (err) {
    throw translateProgramError(err);
  }
}

async function getBalance(address) {
  const owner = parsePubkey(address, "address");
  const { program, programId, mintStatePda } = await ensureProgramIsUsable();
  const userBalancePda = balancePda(programId, mintStatePda, owner);

  try {
    const account = await program.account.userBalance.fetch(userBalancePda);
    return Number(account.amount.toString());
  } catch (err) {
    // No balance account yet for this address == balance of 0, same as an
    // ERC20's default mapping value.
    if (err.message && err.message.includes("Account does not exist")) {
      return 0;
    }
    throw translateProgramError(err);
  }
}

async function getTokenInfo() {
  const { program, mintStatePda } = await ensureProgramIsUsable();
  const mintState = await program.account.mintState.fetch(mintStatePda);
  return {
    name: mintState.name,
    symbol: mintState.symbol,
    totalSupply: Number(mintState.totalSupply.toString()),
    owner: mintState.owner.toBase58(),
  };
}

module.exports = {
  mintTokens,
  burnTokens,
  getBalance,
  getTokenInfo,
  ensureProgramIsUsable,
};
