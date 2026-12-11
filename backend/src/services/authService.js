const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const PASSWORD_ROUNDS = 12;
const tokenSecret =
  process.env.JWT_SECRET || crypto.randomBytes(48).toString("base64url");

if (!process.env.JWT_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("JWT_SECRET must be set before starting the server in production");
}

async function hashPassword(password) {
  return bcrypt.hash(password, PASSWORD_ROUNDS);
}

async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

function createAuthToken(user) {
  return jwt.sign({ sub: user._id.toString() }, tokenSecret, {
    expiresIn: "12h",
    issuer: "taskhub-api",
  });
}

function verifyAuthToken(token) {
  return jwt.verify(token, tokenSecret, { issuer: "taskhub-api" });
}

function toPublicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    loginId: user.loginId?.toUpperCase(),
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

module.exports = {
  createAuthToken,
  hashPassword,
  toPublicUser,
  verifyAuthToken,
  verifyPassword,
};
