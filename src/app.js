const express = require("express");
const healthRoutes = require("./routes/healthRoutes");
const tokenRoutes = require("./routes/tokenRoutes");
const { errorHandler } = require("./middlewares/errorHandler");

function createApp() {
  const app = express();
  app.use(express.json());

  app.use(healthRoutes);
  app.use(tokenRoutes);

  // Must be registered last: Express only treats a 4-arg function as an
  // error-handling middleware, so this catches errors from every route above.
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
