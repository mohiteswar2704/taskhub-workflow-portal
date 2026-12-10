require("dotenv").config({
  path: require("path").resolve(__dirname, "..", "..", ".env"),
});

if (!process.env.MONGO_URI && process.env.MONGODB_URI) {
  process.env.MONGO_URI = process.env.MONGODB_URI;
}

const crypto = require("node:crypto");
const mongoose = require("mongoose");

const connectDatabase = require("../config/db");
const Comment = require("../models/Comment");
const Task = require("../models/Task");
const TaskLog = require("../models/TaskLog");
const User = require("../models/User");
const { generateEmbedding } = require("../services/embeddingService");

const usersToSeed = [
  { key: "admin", name: "Avery Admin", email: "avery.admin@taskhub.example", role: "Admin" },
  { key: "manager", name: "Morgan Manager", email: "morgan.manager@taskhub.example", role: "Manager" },
  { key: "developer", name: "Devon Developer", email: "devon.developer@taskhub.example", role: "Developer" },
  { key: "viewer", name: "Val Viewer", email: "val.viewer@taskhub.example", role: "Viewer" },
];

const tasksToSeed = [
  {
    title: "[Seed] Plan dashboard navigation",
    description: "Outline the main workflow dashboard sections and navigation.",
    status: "Backlog",
    priority: "Medium",
    assignee: "developer",
    creator: "manager",
  },
  {
    title: "[Seed] Review accessibility checklist",
    description: "Collect accessibility requirements for the task board.",
    status: "Backlog",
    priority: "Low",
    assignee: "viewer",
    creator: "admin",
  },
  {
    title: "[Seed] Build task summary cards",
    description: "Implement responsive status summary cards for the dashboard.",
    status: "Todo",
    priority: "High",
    assignee: "developer",
    creator: "manager",
  },
  {
    title: "[Seed] Connect user directory",
    description: "Load team members for task assignment and role switching.",
    status: "Todo",
    priority: "Medium",
    assignee: "manager",
    creator: "admin",
  },
  {
    title: "[Seed] Implement workflow board",
    description: "Create columns for each task workflow status.",
    status: "In Progress",
    priority: "Critical",
    assignee: "developer",
    creator: "manager",
  },
  {
    title: "[Seed] Add semantic task search",
    description: "Search tasks by natural-language descriptions and intent.",
    status: "In Progress",
    priority: "High",
    assignee: "developer",
    creator: "admin",
  },
  {
    title: "[Seed] Verify assignment permissions",
    description: "Check that only managers and admins can assign tasks.",
    status: "Review",
    priority: "High",
    assignee: "manager",
    creator: "admin",
  },
  {
    title: "[Seed] Publish workflow release notes",
    description: "Summarize completed workflow improvements for the team.",
    status: "Done",
    priority: "Low",
    assignee: "viewer",
    creator: "manager",
  },
];

function createDemoPasswordHash() {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync("taskhub-demo-only", salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

async function seedData() {
  await connectDatabase();

  const users = {};
  for (const userData of usersToSeed) {
    users[userData.key] = await User.findOneAndUpdate(
      { email: userData.email },
      {
        $set: { name: userData.name, role: userData.role },
        $setOnInsert: { passwordHash: createDemoPasswordHash() },
      },
      { new: true, upsert: true, runValidators: true },
    );
  }

  const seededTitles = tasksToSeed.map(({ title }) => title);
  const existingTasks = await Task.find({ title: { $in: seededTitles } }).select("_id");
  const existingIds = existingTasks.map(({ _id }) => _id);

  if (existingIds.length > 0) {
    await Promise.all([
      TaskLog.deleteMany({ taskId: { $in: existingIds } }),
      Comment.deleteMany({ taskId: { $in: existingIds } }),
      Task.deleteMany({ _id: { $in: existingIds } }),
    ]);
  }

  for (const taskData of tasksToSeed) {
    const task = new Task({
      title: taskData.title,
      description: taskData.description,
      status: taskData.status,
      priority: taskData.priority,
      assigneeId: users[taskData.assignee]._id,
      createdBy: users[taskData.creator]._id,
      embedding: await generateEmbedding(
        `${taskData.title}. ${taskData.description}. Priority: ${taskData.priority}. Status: ${taskData.status}`,
      ),
    });
    await task.save();

    await Promise.all([
      TaskLog.create({
        taskId: task._id,
        actorId: users[taskData.creator]._id,
        action: "CREATED",
        toValue: taskData.status,
      }),
      Comment.create({
        taskId: task._id,
        authorId: users[taskData.assignee]._id,
        content: `Seed discussion for "${taskData.title.replace("[Seed] ", "")}".`,
      }),
    ]);
  }

  const collectionNames = [User, Task, TaskLog, Comment].map(
    (model) => model.collection.name,
  );
  const collections = await mongoose.connection.db
    .listCollections({}, { nameOnly: true })
    .toArray();
  const existingCollectionNames = new Set(collections.map(({ name }) => name));
  const missingCollections = collectionNames.filter(
    (name) => !existingCollectionNames.has(name),
  );

  if (missingCollections.length > 0) {
    throw new Error(`Seed verification failed for collections: ${missingCollections.join(", ")}`);
  }

  console.log(
    JSON.stringify(
      {
        usersSeeded: usersToSeed.length,
        tasksSeeded: tasksToSeed.length,
        taskLogsSeeded: tasksToSeed.length,
        commentsSeeded: tasksToSeed.length,
        collectionsVerified: collectionNames,
      },
      null,
      2,
    ),
  );
}

seedData()
  .catch((error) => {
    console.error("Failed to seed TaskHub data:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
