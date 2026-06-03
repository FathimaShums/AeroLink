const jwt = require("jsonwebtoken");
const logger = require("../config/logger");

const JWT_SECRET = process.env.JWT_SECRET || "aerolink-super-secret-key-2026";

const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    logger.warn("Authorization header missing");
    return res.status(401).json({
      success: false,
      error: { message: "Access denied. No token provided.", status: 401 }
    });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    logger.warn("Malformed Authorization header");
    return res.status(401).json({
      success: false,
      error: { message: "Access denied. Token malformed.", status: 401 }
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    logger.error(`Token verification failed: ${error.message}`);
    return res.status(401).json({
      success: false,
      error: { message: "Invalid or expired token.", status: 401 }
    });
  }
};

const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({
        success: false,
        error: { message: "Forbidden. Role information missing.", status: 403 }
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn(`User ${req.user.username} with role ${req.user.role} attempted unauthorized access`);
      return res.status(403).json({
        success: false,
        error: { message: "Forbidden. Insufficient permissions.", status: 403 }
      });
    }

    next();
  };
};

module.exports = {
  authenticateJWT,
  requireRole
};
