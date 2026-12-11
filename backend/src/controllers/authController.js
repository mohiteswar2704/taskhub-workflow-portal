const User = require("../models/User");
const {
  createAuthToken,
  hashPassword,
  toPublicUser,
  verifyPassword,
} = require("../services/authService");

const ROLE_PREFIXES = {
  Admin: "ADM",
  Manager: "MGR",
  Employee: "EMP",
};
const ALLOWED_ACCOUNT_ROLES = new Set(["Manager", "Employee"]);
const MIN_PASSWORD_LENGTH = 10;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizeLoginId(loginId) {
  return typeof loginId === "string" ? loginId.trim().toLowerCase() : "";
}

function validateAccountName(name) {
  if (typeof name !== "string" || !name.trim()) {
    throw httpError(400, "name is required");
  }
}

function validateAccountDetails(name, password) {
  validateAccountName(name);
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw httpError(400, `password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
}

async function nextLoginId(role) {
  const prefix = ROLE_PREFIXES[role];
  if (!prefix) throw httpError(400, "Unsupported account role");

  const pattern = new RegExp(`^${prefix}-(\\d+)$`, "i");
  const loginIds = await User.distinct("loginId", { loginId: pattern });
  const lastNumber = loginIds.reduce((largest, loginId) => {
    const match = loginId.match(pattern);
    return match ? Math.max(largest, Number(match[1])) : largest;
  }, 0);

  return `${prefix}-${String(lastNumber + 1).padStart(4, "0")}`.toLowerCase();
}

async function getSetupStatus(_request, response) {
  const configuredAdmin = await User.exists({
    role: "Admin",
    loginId: { $exists: true, $nin: ["", null] },
  });
  const unconfiguredAdmin = await User.exists({
    role: "Admin",
    $or: [{ loginId: { $exists: false } }, { loginId: null }, { loginId: "" }],
  });

  response.json({
    required: !configuredAdmin,
    available: Boolean(unconfiguredAdmin),
  });
}

async function setupAdmin(request, response) {
  const { name, password } = request.body || {};
  validateAccountDetails(name, password);

  const loginId = await nextLoginId("Admin");
  const passwordHash = await hashPassword(password);
  const admin = await User.findOneAndUpdate(
    {
      role: "Admin",
      $or: [{ loginId: { $exists: false } }, { loginId: null }, { loginId: "" }],
    },
    { $set: { name: name.trim(), loginId, passwordHash } },
    { new: true, runValidators: true },
  );

  if (!admin) {
    throw httpError(409, "Admin setup is no longer available. Sign in instead.");
  }

  response.status(201).json({
    token: createAuthToken(admin),
    user: toPublicUser(admin),
  });
}

async function login(request, response) {
  const { loginId, password } = request.body || {};
  const normalizedLoginId = normalizeLoginId(loginId);
  if (!normalizedLoginId || typeof password !== "string") {
    throw httpError(400, "loginId and password are required");
  }

  const user = await User.findOne({ loginId: normalizedLoginId }).select(
    "+passwordHash",
  );
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw httpError(401, "Invalid login ID or password");
  }

  response.json({
    token: createAuthToken(user),
    user: toPublicUser(user),
  });
}

async function getCurrentUser(request, response) {
  response.json(toPublicUser(request.user));
}

async function createManagedUser(request, response) {
  const { name, password, role } = request.body || {};
  validateAccountName(name);

  if (!ALLOWED_ACCOUNT_ROLES.has(role)) {
    throw httpError(400, "role must be Manager or Employee");
  }
  if (password !== undefined && password !== "") {
    validateAccountDetails(name, password);
  } else if (process.env.NODE_ENV === "production") {
    throw httpError(400, "A custom password is required in production");
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const loginId = await nextLoginId(role);
    try {
      const passwordHash = await hashPassword(password || loginId.toUpperCase());
      const user = await User.create({
        name: name.trim(),
        loginId,
        email: `${loginId}@taskhub.local`,
        passwordHash,
        role,
      });
      return response.status(201).json(toPublicUser(user));
    } catch (error) {
      if (error.code !== 11000 || !error.keyPattern?.loginId) throw error;
    }
  }

  throw httpError(409, "Could not allocate a unique login ID. Try again.");
}

module.exports = {
  createManagedUser,
  getCurrentUser,
  getSetupStatus,
  login,
  setupAdmin,
};
