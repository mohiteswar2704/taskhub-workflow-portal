const mongoose = require("mongoose");

const TASK_LOG_ACTIONS = ["CREATED", "STATUS_CHANGED", "ASSIGNED"];
const taskLogSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    action: {
      type: String,
      enum: TASK_LOG_ACTIONS,
      required: true,
    },
    fromValue: String,
    toValue: String,
  },
  { timestamps: true },
);

taskLogSchema.index({ taskId: 1, createdAt: -1 });

module.exports = mongoose.model("TaskLog", taskLogSchema);
