import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "mcp-admin-session-expiry-"));
const originalNow = Date.now;
process.env.WORKBENCH_PATH = path.join(tmp, "workbench");
process.env.ADMIN_PORT = "43127";
process.env.ADMIN_TOKEN = "admin-session-test-token";
process.env.MCP_AUTH_TOKEN = "mcp-session-test-token";
process.env.WORKBENCH_BOOTSTRAP_TOKEN = "one-time-bootstrap-test-token";

try {
  const auth = await import("../dist/lib/local-auth.js");
  await auth.initializeLocalAuth();

  let cookie = "";
  const response = {
    setHeader(name, value) {
      if (name.toLowerCase() === "set-cookie") cookie = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  assert.equal(auth.createAdminBrowserSession("one-time-bootstrap-test-token", response), true);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Max-Age=604800/);
  const request = { headers: { cookie: cookie.split(";")[0] } };

  let nextCalled = false;
  auth.requireAdminAuth(request, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true, "a newly issued browser session must be accepted");

  const issuedAt = originalNow();
  Date.now = () => issuedAt + 7 * 24 * 60 * 60 * 1000 + 1;
  nextCalled = false;
  response.statusCode = undefined;
  auth.requireAdminAuth(request, response, () => { nextCalled = true; });
  assert.equal(nextCalled, false, "an expired browser session must not be accepted server-side");
  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { error: "Workbench authentication required" });

  console.log("PASS: Admin browser sessions expire server-side after seven days");
} finally {
  Date.now = originalNow;
  await fs.rm(tmp, { recursive: true, force: true });
}