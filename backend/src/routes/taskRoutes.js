const express = require("express");

const taskController = require("../controllers/taskController");

const router = express.Router();

function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

router.get("/", asyncHandler(taskController.getTasks));
router.post("/", asyncHandler(taskController.createTask));
router.post("/search", asyncHandler(taskController.searchTasks));
router.patch("/:id/status", asyncHandler(taskController.changeTaskStatus));
router.patch("/:id/assign", asyncHandler(taskController.assignTask));
router.get("/:id/activity", asyncHandler(taskController.getTaskActivity));
router.post("/:id/comments", asyncHandler(taskController.createComment));

module.exports = router;
