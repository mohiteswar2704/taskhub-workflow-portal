const mongoose = require("mongoose");

const TASK_STATUSES = ["Backlog", "Todo", "In Progress", "Review", "Done"];
const TASK_PRIORITIES = ["Low", "Medium", "High", "Critical"];
const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "Backlog",
      required: true,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "Medium",
      required: true,
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    dueDate: Date,
    embedding: {
      type: [Number],
      default: undefined,
      validate: {
        validator: (value) => value === undefined || value.length === 384,
        message: "Task embedding must contain exactly 384 dimensions",
      },
    },
  },
  { timestamps: true },
);

taskSchema.index({ status: 1, assigneeId: 1 });

module.exports = mongoose.model("Task", taskSchema);
