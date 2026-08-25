const config = require("./config");
const logger = require("./utils/logger");
const { createApp } = require("./app");

const app = createApp();

app.listen(config.port, () => {
  logger.info(`TestToken backend listening on port ${config.port}`);
  logger.info(`RPC: ${config.rpcUrl}`);
  logger.info(`Program ID: ${config.programId}`);
});
