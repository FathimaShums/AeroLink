const logger = require("../config/logger");

module.exports = (err, req, res, next) => {
  logger.error({
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    success: false,
    error: {
      message: err.message || "Internal Server Error",
      status
    }
  });
};
