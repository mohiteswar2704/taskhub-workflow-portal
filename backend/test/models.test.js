const assert = require("node:assert/strict");
const test = require("node:test");

const Comment = require("../src/models/Comment");
const Task = require("../src/models/Task");
const TaskLog = require("../src/models/TaskLog");
const User = require("../src/models/User");

const validUserId = "507f1f77bcf86cd799439011";
const validTaskId = "507f1f77bcf86cd799439012";

test("User defaults to Developer and rejects roles outside the supported set", async () => {
  const user = new User({
    name: "Casey User",
    email: "casey@example.com",
    passwordHash: "hashed-password",
  });

  assert.equal(user.role, "Developer");

  user.role = "Guest";
  await assert.rejects(user.validate(), (error) => Boolean(error.errors.role));
});

test("Task defaults to Backlog and accepts only 384-value embeddings", async () => {
  const task = new Task({ title: "Implement workflow", createdBy: validUserId });

  assert.equal(task.status, "Backlog");
  await task.validate();

  task.embedding = Array(384).fill(0.25);
  await task.validate();

  task.embedding = Array(383).fill(0.25);
  await assert.rejects(
    task.validate(),
    (error) => error.errors.embedding?.message === "Task embedding must contain exactly 384 dimensions",
  );
});

test("TaskLog and Comment require linked records and content", async () => {
  const taskLog = new TaskLog({
    taskId: validTaskId,
    actorId: validUserId,
    action: "STATUS_CHANGED",
    fromValue: "Todo",
    toValue: "In Progress",
  });
  const comment = new Comment({
    taskId: validTaskId,
    authorId: validUserId,
    content: "Work has started.",
  });

  await taskLog.validate();
  await comment.validate();

  comment.content = "";
  await assert.rejects(comment.validate(), (error) => Boolean(error.errors.content));
});
