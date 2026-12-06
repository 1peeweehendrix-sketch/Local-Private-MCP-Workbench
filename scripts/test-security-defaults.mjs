import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { freePorts } from "./test-ports.mjs";
import { setupNeeded, writeEnvValues } from "./setup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "mcp-security-defaults-"));
const [port, adminPort] = await freePorts(2);
const base = `http://127.0.0.1:${port}`;
const project = path.join(tmp, "project");
await fs.mkdir(project, { recursive: true });

// Setup and Admin UI must keep environment files private on POSIX systems,
// including when an existing file was created with permissive permissions.
const setupRoot = path.join(tmp, "setup-permissions");
await fs.mkdir(setupRoot, { recursive: true });
const setupEnv = path.join(setupRoot, ".env");
await fs.writeFile(setupEnv, "EXISTING=value\n");
if (process.platform !== "win32") await fs.chmod(setupEnv, 0o644);
writeEnvValues(setupRoot, { OPENAI_TUNNEL_API_KEY: "synthetic-test-secret" });
if (process.platform !== "win32") {
  assert.equal((await fs.stat(setupEnv)).mode & 0o777, 0o600, "setup must restrict .env permissions to 0600");
}
assert.equal(setupNeeded(setupRoot, { SETUP_VERSION: "1" }), false, "missing tunnel mode must resolve to local-only without requiring cloudflared");
const startSource = await fs.readFile(path.join(root, "scripts/start.mjs"), "utf8");
assert.ok(startSource.includes('process.env.TUNNEL_MODE || "off"'), "launcher must default to no public tunnel");
const adminRoutesSource = await fs.readFile(path.join(root, "src/admin/routes.ts"), "utf8");
assert.ok(adminRoutesSource.includes('await fs.writeFile(envPath, next, { encoding: "utf-8", mode: 0o600 });'), "Admin UI must create .env with restrictive permissions");
assert.ok(adminRoutesSource.includes("await fs.chmod(envPath, 0o600);"), "Admin UI must repair permissive .env permissions");
console.log("PASS: setup and Admin UI protect .env permissions; public tunnel defaults to off");

const upstreamConfig = path.join(tmp, "upstream.json");
await fs.writeFile(upstreamConfig, JSON.stringify({ version: 1, servers: [] }));

const env = {
  ...process.env,
  PORT: String(port),
  ADMIN_PORT: String(adminPort),
  WORKSPACE_PATH: project,
  WORKBENCH_PATH: path.join(tmp, "workbench"),
  MCP_UPSTREAM_CONFIG: upstreamConfig,
  MCP_AUTH_TOKEN: "security-test-mcp-token",
  ADMIN_TOKEN: "security-test-admin-token",
  WORKBENCH_BOOTSTRAP_TOKEN: "security-test-bootstrap-token",
  PUBLIC_BASE_URL: base,
  AUDIT_LOG_PATH: path.join(tmp, "audit.log"),
  CHECKPOINT_PATH: path.join(tmp, "checkpoints"),
  MCP_SHELL_STATE_DIR: path.join(tmp, "shell"),
  WORKSPACE_PATHS: "",
  EXTRA_WORKSPACE_PATHS: "",
  ALLOWED_WORKSPACE_PATHS: "",
};
// Exercise the shipped default rather than inheriting a developer's override.
delete env.MCP_HOST;

// Monaco 0.58.0 vendors DOMPurify 3.4.17 in its browser bundle. The current
// SAFE_FOR_TEMPLATES advisory requires that option plus template-engine
// recompilation of the sanitized output. Monaco's sanitizer builds a narrow
// allowlist config and does not enable SAFE_FOR_TEMPLATES.
const monacoPurifyBundle = await fs.readFile(path.join(root, "node_modules/monaco-editor/esm/vs/base/browser/dompurify/dompurify.js"), "utf8");
const monacoSanitizer = await fs.readFile(path.join(root, "node_modules/monaco-editor/esm/vs/base/browser/domSanitize.js"), "utf8");
const monacoMarkdownRenderer = await fs.readFile(path.join(root, "node_modules/monaco-editor/esm/vs/base/browser/markdownRenderer.js"), "utf8");
const bundledPurifyVersion = monacoPurifyBundle.match(/DOMPurify (\d+\.\d+\.\d+)/)?.[1];
assert.ok(bundledPurifyVersion, "Monaco's vendored DOMPurify version must be identifiable for security review");
assert.equal(bundledPurifyVersion, "3.4.17", "Monaco's vendored DOMPurify changed; review its version and update this guard");
assert.doesNotMatch(monacoSanitizer, /SAFE_FOR_TEMPLATES/, "Monaco sanitizer must not enable template-safe mode on its vendored DOMPurify");
assert.doesNotMatch(monacoMarkdownRenderer, /SAFE_FOR_TEMPLATES/, "Monaco markdown renderer must not enable template-safe mode");
assert.match(monacoSanitizer, /ALLOWED_TAGS[\s\S]*ALLOWED_ATTR/, "Monaco sanitizer must retain its explicit tag/attribute allowlist");
console.log(`PASS: Monaco vendors DOMPurify ${bundledPurifyVersion}; its sanitizer keeps an explicit allowlist and does not enable SAFE_FOR_TEMPLATES`);

const child = spawn(process.execPath, [path.join(root, "dist/index.js")], {
  cwd: tmp,
  env,
  windowsHide: true,
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
child.stdout.on("data", chunk => { logs += chunk.toString(); });
child.stderr.on("data", chunk => { logs += chunk.toString(); });

async function stop() {
  if (child.exitCode !== null) return;
  const exited = new Promise(resolve => child.once("exit", resolve));
  if (process.platform === "win32") {
    await new Promise(resolve => {
      const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
      killer.once("close", resolve);
      killer.once("error", resolve);
    });
  } else {
    child.kill("SIGTERM");
  }
  await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 6000))]);
  if (child.exitCode === null) child.kill("SIGKILL");
}

async function waitForHealth() {
  const deadline = Date.now() + 15000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return response;
      lastError = new Error(`health returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (child.exitCode !== null) break;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error(`MCP server did not become healthy: ${lastError ?? logs}`);
}

async function canConnect(host, targetPort) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host, port: targetPort });
    const finish = value => { socket.destroy(); resolve(value); };
    socket.setTimeout(700);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
  });
}

try {
  const response = await waitForHealth();
  const health = await response.json();
  assert.deepEqual(Object.keys(health).sort(), ["name", "status"]);
  assert.equal(health.status, "ok");
  assert.equal(health.name, "codex-mcp-server");

  const unauthenticated = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "security-test", version: "1" } } }),
  });
  assert.equal(unauthenticated.status, 401, "MCP endpoint must reject unauthenticated requests");

  const corsProbe = await fetch(`${base}/mcp`, {
    method: "OPTIONS",
    headers: { Origin: "https://attacker.example", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type" },
  });
  assert.equal(corsProbe.headers.get("access-control-allow-origin"), null, "MCP server must not grant wildcard or reflected cross-origin access");

  const interfaces = Object.values(os.networkInterfaces()).flat().filter(item => item && !item.internal && item.family === "IPv4");
  for (const item of interfaces) {
    assert.equal(await canConnect(item.address, port), false, `default MCP listener unexpectedly reachable on ${item.address}`);
  }

  console.log("PASS: /health exposes only status and service name");
  console.log("PASS: MCP endpoint rejects unauthenticated requests");
  console.log("PASS: MCP server does not emit permissive CORS headers");
  console.log(`PASS: default MCP listener is loopback-only (${interfaces.length} non-loopback IPv4 interface(s) checked)`);
} finally {
  await stop();
  await fs.rm(tmp, { recursive: true, force: true });
}