require("dotenv").config({ path: require("path").resolve(__dirname, ".env") });

if (!process.env.MONGO_URI && process.env.MONGODB_URI) {
  process.env.MONGO_URI = process.env.MONGODB_URI;
}

const cors = require("cors");
const express = require("express");
const connectDatabase = require("./src/config/db");
const User = require("./src/models/User");
const { authenticate } = require("./src/middleware/roleGuard");
const authRoutes = require("./src/routes/authRoutes");
const taskRoutes = require("./src/routes/taskRoutes");
const userRoutes = require("./src/routes/userRoutes");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/users", authenticate, userRoutes);
app.use("/api/tasks", authenticate, taskRoutes);

app.use((request, response, next) => {
  const error = new Error(`Route not found: ${request.method} ${request.originalUrl}`);
  error.status = 404;
  next(error);
});

app.use((error, _request, response, next) => {
  if (response.headersSent) return next(error);

  const status =
    error.status ||
    (error.name === "ValidationError" || error.name === "CastError"
      ? 400
      : error.code === 11000
        ? 409
        : 500);

  if (status >= 500) console.error(error);
  response.status(status).json({
    message: status >= 500 ? "Internal server error" : error.message,
  });
});

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.warn("JWT_SECRET is unset; development tokens will expire when the API restarts.");
  }

  await connectDatabase();
  await User.updateMany(
    { role: { $in: ["Developer", "Viewer"] } },
    { $set: { role: "Employee" } },
  );

  app.listen(port, () => {
    console.log(`TaskHub API listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start TaskHub API:", error);
  process.exitCode = 1;
});
