const express = require("express");

const authController = require("../controllers/authController");
const { authenticate } = require("../middleware/roleGuard");

const router = express.Router();

function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

router.get("/setup-status", asyncHandler(authController.getSetupStatus));
router.post("/setup", asyncHandler(authController.setupAdmin));
router.post("/login", asyncHandler(authController.login));
router.get("/me", authenticate, asyncHandler(authController.getCurrentUser));

module.exports = router;
