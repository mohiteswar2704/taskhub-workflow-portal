require("dotenv").config({
  path: require("path").resolve(__dirname, "..", "..", ".env"),
});

if (!process.env.MONGO_URI && process.env.MONGODB_URI) {
  process.env.MONGO_URI = process.env.MONGODB_URI;
}

const crypto = require("node:crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const connectDatabase = require("../config/db");
const Comment = require("../models/Comment");
const Task = require("../models/Task");
const TaskLog = require("../models/TaskLog");
const User = require("../models/User");
const { generateEmbedding } = require("../services/embeddingService");

const ROLE_PREFIXES = { Admin: "ADM", Manager: "MGR", Employee: "EMP" };
const DEVELOPMENT_ADMIN_PASSWORD = "admin";
const generatedCredentials = [];

const usersToSeed = [
  { key: "admin", name: "Avery Admin", email: "avery.admin@taskhub.example", role: "Admin" },
  { key: "manager", name: "Morgan Manager", email: "morgan.manager@taskhub.example", role: "Manager" },
  { key: "employee1", name: "Devon Employee", email: "devon.developer@taskhub.example", role: "Employee" },
  { key: "employee2", name: "Val Employee", email: "val.viewer@taskhub.example", role: "Employee" },
];

const tasksToSeed = [
  {
    title: "[Seed] Plan dashboard navigation",
    description: "Outline the main workflow dashboard sections and navigation.",
    status: "Backlog",
    priority: "Medium",
    assignee: "employee1",
    creator: "manager",
  },
  {
    title: "[Seed] Review accessibility checklist",
    description: "Collect accessibility requirements for the task board.",
    status: "Backlog",
    priority: "Low",
    assignee: "employee2",
    creator: "admin",
  },
  {
    title: "[Seed] Build task summary cards",
    description: "Implement responsive status summary cards for the dashboard.",
    status: "Todo",
    priority: "High",
    assignee: "employee1",
    creator: "manager",
  },
  {
    title: "[Seed] Connect user directory",
    description: "Load team members for task assignment and role switching.",
    status: "Todo",
    priority: "Medium",
    assignee: "employee2",
    creator: "admin",
  },
  {
    title: "[Seed] Implement workflow board",
    description: "Create columns for each task workflow status.",
    status: "In Progress",
    priority: "Critical",
    assignee: "employee1",
    creator: "manager",
  },
  {
    title: "[Seed] Add semantic task search",
    description: "Search tasks by natural-language descriptions and intent.",
    status: "In Progress",
    priority: "High",
    assignee: "employee1",
    creator: "admin",
  },
  {
    title: "[Seed] Verify assignment permissions",
    description: "Check that only managers and admins can assign tasks.",
    status: "Review",
    priority: "High",
    assignee: "employee1",
    creator: "admin",
  },
  {
    title: "[Seed] Publish workflow release notes",
    description: "Summarize completed workflow improvements for the team.",
    status: "Done",
    priority: "Low",
    assignee: "employee2",
    creator: "manager",
  },
];

async function nextLoginId(role) {
  const prefix = ROLE_PREFIXES[role];
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, "i");
  const existingIds = await User.distinct("loginId", { loginId: pattern });
  const nextNumber = existingIds.reduce((largest, loginId) => {
    const match = loginId.match(pattern);
    return match ? Math.max(largest, Number(match[1])) : largest;
  }, 0) + 1;

  return `${prefix}-${String(nextNumber).padStart(4, "0")}`.toLowerCase();
}

function getSeedPassword(role, environment = process.env, loginId) {
  if (role !== "Admin") {
    if (!loginId) return "";
    return environment.NODE_ENV === "production"
      ? environment[`TASKHUB_DEFAULT_${role.toUpperCase()}_PASSWORD`] || ""
      : loginId.toUpperCase();
  }
  return (
    environment.TASKHUB_DEFAULT_ADMIN_PASSWORD ||
    (environment.NODE_ENV === "production" ? "" : DEVELOPMENT_ADMIN_PASSWORD)
  );
}

async function seedUser(userData) {
  let user = await User.findOne({ email: userData.email });
  if (!user) {
    user = new User({
      name: userData.name,
      email: userData.email,
      role: userData.role,
      passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 12),
    });
  } else {
    user.name = userData.name;
    user.role = userData.role;
  }

  if (!user.loginId) {
    const loginId = await nextLoginId(userData.role);
    const password = getSeedPassword(userData.role, process.env, loginId);

    if (!password) {
      throw new Error(
        userData.role === "Admin"
          ? "Set TASKHUB_DEFAULT_ADMIN_PASSWORD before seeding an Admin in production"
          : `Set TASKHUB_DEFAULT_${userData.role.toUpperCase()}_PASSWORD before seeding in production`,
      );
    }

    user.loginId = loginId;
    user.passwordHash = await bcrypt.hash(password, 12);
    if (process.env.NODE_ENV !== "production") {
      generatedCredentials.push({ name: user.name, loginId: loginId.toUpperCase(), password });
    }
  }

  await user.save();
  return user;
}

async function resetManagedAccountPasswords() {
  if (process.env.NODE_ENV === "production") return 0;

  const users = await User.find({
    role: { $in: ["Manager", "Employee"] },
    loginId: { $exists: true, $ne: "" },
  }).select("+passwordHash");
  let updatedCount = 0;

  for (const user of users) {
    const password = user.loginId.toUpperCase();
    const hasBcryptHash = /^\$2[aby]\$\d{2}\$/.test(user.passwordHash || "");
    const alreadyMatches = hasBcryptHash
      ? await bcrypt.compare(password, user.passwordHash)
      : false;
    if (alreadyMatches) continue;

    user.passwordHash = await bcrypt.hash(password, 12);
    await user.save();
    updatedCount += 1;
  }

  return updatedCount;
}

async function updatePasswordsOnly() {
  await connectDatabase();
  const managedPasswordsUpdated = await resetManagedAccountPasswords();
  console.log(JSON.stringify({ managedPasswordsUpdated }, null, 2));
}

async function seedData() {
  await connectDatabase();

  const users = {};
  for (const userData of usersToSeed) {
    users[userData.key] = await seedUser(userData);
  }
  const managedPasswordsUpdated = await resetManagedAccountPasswords();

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
        managedPasswordsUpdated,
        initialCredentials: generatedCredentials,
        collectionsVerified: collectionNames,
      },
      null,
      2,
    ),
  );
}

if (require.main === module) {
  const operation = process.argv.includes("--passwords-only")
    ? updatePasswordsOnly()
    : seedData();
  operation
    .catch((error) => {
      console.error("Failed to seed TaskHub data:", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
    });
}

module.exports = {
  getSeedPassword,
  resetManagedAccountPasswords,
  seedData,
  updatePasswordsOnly,
};
