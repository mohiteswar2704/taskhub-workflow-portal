const mongoose = require("mongoose");

const Comment = require("../models/Comment");
const Task = require("../models/Task");
const TaskLog = require("../models/TaskLog");
const User = require("../models/User");
const { generateEmbedding } = require("../services/embeddingService");

const TASK_STATUSES = ["Backlog", "Todo", "In Progress", "Review", "Done"];
const PRIVILEGED_ROLES = new Set(["Admin", "Manager"]);

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function requireActor(request) {
  const actor = request.user;
  const id = actor && (actor._id || actor.id);

  if (!id || !mongoose.isValidObjectId(id)) {
    throw httpError(401, "Authentication required");
  }

  return { id, role: actor.role };
}

function requirePrivilegedActor(request) {
  const actor = requireActor(request);
  if (!PRIVILEGED_ROLES.has(actor.role)) {
    throw httpError(403, "Admin or Manager role required");
  }
  return actor;
}

function taskScopeForActor(actor) {
  return actor.role === "Employee" ? { assigneeId: actor.id } : {};
}

function assertTaskAccess(task, actor, action) {
  if (
    actor.role === "Employee" &&
    (!task.assigneeId || task.assigneeId.toString() !== actor.id.toString())
  ) {
    throw httpError(403, `Employees can only ${action} tasks assigned to them`);
  }
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw httpError(400, "Invalid task id");
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isVectorIndexError(error) {
  return (
    error.code === 27 ||
    /vector.*index|index.*vector|task_vector_index/i.test(error.message || "")
  );
}

async function getTasks(request, response) {
  const actor = requireActor(request);
  const filters = {};
  if (request.query.status) filters.status = request.query.status;
  if (request.query.priority) filters.priority = request.query.priority;
  Object.assign(filters, taskScopeForActor(actor));

  const tasks = await Task.find(filters)
    .populate("assigneeId")
    .populate("createdBy");

  response.json(tasks);
}

async function createTask(request, response) {
  const actor = requirePrivilegedActor(request);
  const body = request.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = body.description === undefined ? "" : body.description;
  const assigneeId = body.assigneeId;

  if (!title) throw httpError(400, "title is required");
  if (typeof description !== "string") {
    throw httpError(400, "description must be a string");
  }
  if (!mongoose.isValidObjectId(assigneeId)) {
    throw httpError(400, "A valid Employee assigneeId is required");
  }

  const assignee = await User.findById(assigneeId);
  if (!assignee) throw httpError(404, "Assignee not found");
  if (assignee.role !== "Employee" || !assignee.loginId) {
    throw httpError(400, "Tasks can be assigned only to active Employee accounts");
  }

  const task = new Task({
    title,
    description,
    priority: body.priority ?? "Medium",
    status: body.status ?? "Backlog",
    assigneeId: assignee._id,
    createdBy: actor.id,
  });
  await task.validate();

  task.embedding = await generateEmbedding(
    `${task.title}. ${task.description}. Priority: ${task.priority}. Status: ${task.status}`,
  );
  await task.save();

  await TaskLog.create({
    taskId: task._id,
    actorId: actor.id,
    action: "CREATED",
    toValue: task.status,
  });
  await TaskLog.create({
    taskId: task._id,
    actorId: actor.id,
    action: "ASSIGNED",
    toValue: assignee._id.toString(),
  });

  response.status(201).json(task);
}

async function changeTaskStatus(request, response) {
  const actor = requireActor(request);
  validateId(request.params.id);

  const task = await Task.findById(request.params.id);
  if (!task) throw httpError(404, "Task not found");
  assertTaskAccess(task, actor, "update");

  const nextStatus = request.body && request.body.status;
  const currentIndex = TASK_STATUSES.indexOf(task.status);
  const nextIndex = TASK_STATUSES.indexOf(nextStatus);
  if (nextIndex !== currentIndex + 1) {
    throw httpError(400, "Task status must move to the next workflow status");
  }

  if (
    task.status === "Review" &&
    nextStatus === "Done" &&
    !PRIVILEGED_ROLES.has(actor.role)
  ) {
    throw httpError(403, "Only Admin or Manager can move a task from Review to Done");
  }

  const previousStatus = task.status;
  const embedding = await generateEmbedding(
    `${task.title}. ${task.description}. Priority: ${task.priority}. Status: ${nextStatus}`,
  );

  task.status = nextStatus;
  task.embedding = embedding;
  await task.save();

  await TaskLog.create({
    taskId: task._id,
    actorId: actor.id,
    action: "STATUS_CHANGED",
    fromValue: previousStatus,
    toValue: nextStatus,
  });

  response.json(task);
}

async function assignTask(request, response) {
  const actor = requirePrivilegedActor(request);
  validateId(request.params.id);

  const { assigneeId } = request.body || {};
  if (!mongoose.isValidObjectId(assigneeId)) {
    throw httpError(400, "A valid assigneeId is required");
  }

  const [task, assignee] = await Promise.all([
    Task.findById(request.params.id),
    User.findById(assigneeId),
  ]);
  if (!task) throw httpError(404, "Task not found");
  if (!assignee) throw httpError(404, "Assignee not found");
  if (assignee.role !== "Employee" || !assignee.loginId) {
    throw httpError(400, "Tasks can be assigned only to active Employee accounts");
  }

  const previousAssignee = task.assigneeId ? task.assigneeId.toString() : "";
  task.assigneeId = assignee._id;
  await task.save();

  await TaskLog.create({
    taskId: task._id,
    actorId: actor.id,
    action: "ASSIGNED",
    fromValue: previousAssignee,
    toValue: assignee._id.toString(),
  });

  response.json(task);
}

async function getTaskActivity(request, response) {
  const actor = requireActor(request);
  validateId(request.params.id);
  const task = await Task.findById(request.params.id);
  if (!task) throw httpError(404, "Task not found");
  assertTaskAccess(task, actor, "view activity for");

  const [logs, comments] = await Promise.all([
    TaskLog.find({ taskId: request.params.id })
      .populate("actorId", "name role")
      .lean(),
    Comment.find({ taskId: request.params.id })
      .populate("authorId", "name")
      .lean(),
  ]);

  const activity = [
    ...logs.map((entry) => ({ ...entry, type: "TaskLog" })),
    ...comments.map((entry) => ({ ...entry, type: "Comment" })),
  ].sort((left, right) => left.createdAt - right.createdAt);

  response.json(activity);
}

async function createComment(request, response) {
  const actor = requireActor(request);
  validateId(request.params.id);

  const content =
    request.body && typeof request.body.content === "string"
      ? request.body.content.trim()
      : "";
  if (!content) throw httpError(400, "content is required");

  const task = await Task.findById(request.params.id);
  if (!task) throw httpError(404, "Task not found");
  assertTaskAccess(task, actor, "comment on");

  const comment = await Comment.create({
    taskId: request.params.id,
    authorId: actor.id,
    content,
  });

  response.status(201).json(comment);
}

async function searchTasks(request, response) {
  const actor = requireActor(request);
  const query = request.body && request.body.query;
  if (typeof query !== "string" || !query.trim()) {
    throw httpError(400, "query is required");
  }

  const searchText = query.trim();
  const queryVector = await generateEmbedding(searchText);

  try {
    const vectorPipeline = [
      {
        $vectorSearch: {
          index: "task_vector_index",
          path: "embedding",
          queryVector,
          numCandidates: 50,
          limit: actor.role === "Employee" ? 50 : 10,
        },
      },
    ];
    if (actor.role === "Employee") {
      vectorPipeline.push(
        { $match: { assigneeId: new mongoose.Types.ObjectId(actor.id) } },
        { $limit: 10 },
      );
    }

    const vectorResults = await Task.aggregate(vectorPipeline);

    if (vectorResults.length > 0) {
      const populatedResults = await Task.populate(vectorResults, [
        "assigneeId",
        "createdBy",
      ]);
      return response.json(populatedResults);
    }
  } catch (error) {
    if (!isVectorIndexError(error)) throw error;
  }

  const escapedQuery = escapeRegex(searchText);
  const textResults = await Task.find({
    ...taskScopeForActor(actor),
    $or: [
      { title: { $regex: escapedQuery, $options: "i" } },
      { description: { $regex: escapedQuery, $options: "i" } },
    ],
  })
    .populate("assigneeId")
    .populate("createdBy")
    .sort({ updatedAt: -1 })
    .limit(10);

  response.json(textResults);
}

module.exports = {
  assignTask,
  changeTaskStatus,
  createComment,
  createTask,
  getTaskActivity,
  getTasks,
  searchTasks,
  assertTaskAccess,
  taskScopeForActor,
};
