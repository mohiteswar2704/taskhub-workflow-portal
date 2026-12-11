const mongoose = require("mongoose");
const User = require("../models/User");
const { verifyAuthToken } = require("../services/authService");

async function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ message: "A bearer token is required" });
  }

  try {
    const payload = verifyAuthToken(match[1]);
    if (!payload.sub || !mongoose.isValidObjectId(payload.sub)) {
      return res.status(401).json({ message: "Invalid authentication token" });
    }

    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({ message: "Authentication user was not found" });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({ message: "Authentication token is invalid or expired" });
    }
    return next(error);
  }
}

function requireRoles(...roles) {
  const allowedRoles = new Set(roles);

  return (req, res, next) => {
    if (!req.user || !allowedRoles.has(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to perform this action" });
    }
    return next();
  };
}

const requireAdmin = requireRoles("Admin");
const requireManagerOrAdmin = requireRoles("Admin", "Manager");

module.exports = {
  authenticate,
  requireAdmin,
  requireManagerOrAdmin,
  requireRoles,
};
