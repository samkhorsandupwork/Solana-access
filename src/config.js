require("dotenv").config();

function requireEnv(name) {
  const value = process.env[name];
  if (!value || value.startsWith("REPLACE_WITH")) {
    throw new Error(
      `Missing/placeholder environment variable "${name}". ` +
        `Copy .env.example to .env and fill it in.`
    );
  }
  return value;
}

const config = {
  get rpcUrl() {
    return process.env.RPC_URL || "https://api.devnet.solana.com";
  },
  get programId() {
    return process.env.PROGRAM_ID || "DEFAULT_PROGRAM_ID";
  },
  get ownerSecretKey() {
    return process.env.OWNER_SECRET_KEY || "DEFAULT_OWNER_SECRET_KEY";
  },
  get port() {
    return Number(process.env.PORT) || 3000;
  },
};

module.exports = config;
