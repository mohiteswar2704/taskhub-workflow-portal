const express = require("express");

const authController = require("../controllers/authController");
const User = require("../models/User");
const { requireAdmin, requireManagerOrAdmin } = require("../middleware/roleGuard");

const router = express.Router();

function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

router.get(
  "/",
  requireManagerOrAdmin,
  asyncHandler(async (_request, response) => {
    const users = await User.find({
      loginId: { $exists: true, $ne: "" },
    })
      .sort({ name: 1 })
      .lean();
    response.json(users);
  }),
);

router.post("/", requireAdmin, asyncHandler(authController.createManagedUser));

module.exports = router;
