const mongoose = require("mongoose");
const User = require("../models/User");

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const PRIVILEGED_ROLES = new Set(["Admin", "Manager"]);

async function roleGuard(req, res, next) {
  const userId = req.headers["x-user-id"];

  if (!userId || !mongoose.isValidObjectId(userId)) {
    return res.status(401).json({ message: "A valid x-user-id is required" });
  }

  try {
    const user = await User.findById(userId);

    if (!user) {
      return res.status(401).json({ message: "User was not found" });
    }

    req.user = user;

    if (WRITE_METHODS.has(req.method.toUpperCase()) && user.role === "Viewer") {
      return res.status(403).json({ message: "Viewer role cannot modify data" });
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

function requireManagerOrAdmin(req, res, next) {
  if (!req.user || !PRIVILEGED_ROLES.has(req.user.role)) {
    return res.status(403).json({ message: "Admin or Manager role is required" });
  }

  return next();
}

module.exports = { roleGuard, requireManagerOrAdmin };
