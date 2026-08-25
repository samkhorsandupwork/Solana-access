const tokenService = require("../services/tokenService");

async function mint(req, res) {
  const { to, amount } = req.body || {};
  const transactionHash = await tokenService.mintTokens(to, amount);
  res.status(200).json({
    message: "Tokens minted successfully",
    transactionHash,
  });
}

async function burn(req, res) {
  const { amount } = req.body || {};
  const transactionHash = await tokenService.burnTokens(amount);
  res.status(200).json({
    message: "Tokens burned successfully",
    transactionHash,
  });
}

async function getBalance(req, res) {
  const balance = await tokenService.getBalance(req.params.address);
  res.status(200).json({ balance });
}

async function getTokenInfo(req, res) {
  const info = await tokenService.getTokenInfo();
  res.status(200).json(info);
}

module.exports = { mint, burn, getBalance, getTokenInfo };
