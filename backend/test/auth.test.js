const assert = require("node:assert/strict");
const test = require("node:test");

const {
  createAuthToken,
  hashPassword,
  toPublicUser,
  verifyAuthToken,
  verifyPassword,
} = require("../src/services/authService");
const {
  assertTaskAccess,
  taskScopeForActor,
} = require("../src/controllers/taskController");
const { getSeedPassword } = require("../src/seed/seedData");

test("Admin seed uses the development default but requires an explicit production password", () => {
  assert.equal(getSeedPassword("Admin", { NODE_ENV: "development" }), "admin");
  assert.equal(getSeedPassword("Admin", { NODE_ENV: "production" }), "");
  assert.equal(
    getSeedPassword("Admin", {
      NODE_ENV: "production",
      TASKHUB_DEFAULT_ADMIN_PASSWORD: "a-strong-deployment-secret",
    }),
    "a-strong-deployment-secret",
  );
});

test("Manager and Employee development passwords match their generated login IDs", () => {
  assert.equal(
    getSeedPassword("Manager", { NODE_ENV: "development" }, "mgr-0002"),
    "MGR-0002",
  );
  assert.equal(
    getSeedPassword("Employee", { NODE_ENV: "development" }, "emp-0001"),
    "EMP-0001",
  );
  assert.equal(
    getSeedPassword("Employee", { NODE_ENV: "production" }, "emp-0001"),
    "",
  );
  assert.equal(
    getSeedPassword(
      "Employee",
      {
        NODE_ENV: "production",
        TASKHUB_DEFAULT_EMPLOYEE_PASSWORD: "employee-bootstrap-secret",
      },
      "emp-0001",
    ),
    "employee-bootstrap-secret",
  );
});

test("passwords are hashed and can be verified without exposing the original value", async () => {
  const password = "safe-example-password";
  const passwordHash = await hashPassword(password);

  assert.notEqual(passwordHash, password);
  assert.equal(await verifyPassword(password, passwordHash), true);
  assert.equal(await verifyPassword("incorrect-password", passwordHash), false);
});

test("auth tokens identify users and public user data excludes password hashes", () => {
  const id = "507f1f77bcf86cd799439011";
  const user = {
    _id: id,
    name: "Taylor Employee",
    loginId: "emp-0001",
    role: "Employee",
    passwordHash: "private-hash",
  };
  const token = createAuthToken(user);

  assert.equal(verifyAuthToken(token).sub, id);
  assert.equal(toPublicUser(user).passwordHash, undefined);
  assert.equal(toPublicUser(user).loginId, "EMP-0001");
});

test("employees are scoped to assigned tasks while managers and admins see all tasks", () => {
  const employeeId = "507f1f77bcf86cd799439011";

  assert.deepEqual(taskScopeForActor({ id: employeeId, role: "Employee" }), {
    assigneeId: employeeId,
  });
  assert.deepEqual(taskScopeForActor({ id: employeeId, role: "Manager" }), {});
  assert.deepEqual(taskScopeForActor({ id: employeeId, role: "Admin" }), {});

  assert.throws(
    () =>
      assertTaskAccess(
        { assigneeId: "507f1f77bcf86cd799439012" },
        { id: employeeId, role: "Employee" },
        "update",
      ),
    (error) => error.status === 403,
  );
  assert.doesNotThrow(() =>
    assertTaskAccess(
      { assigneeId: employeeId },
      { id: employeeId, role: "Employee" },
      "update",
    ),
  );
});
