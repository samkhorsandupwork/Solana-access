const notFoundImage = require("../../public/404.svg");

class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.notFoundImage = notFoundImage;
  }
}

module.exports = { ApiError };
