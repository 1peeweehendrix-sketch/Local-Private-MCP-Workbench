import { spawn } from "node:child_process";
import path from "path";
import os from "node:os";
import { fileURLToPath } from "url";

const scratch = process.env.GOAL_SCRATCH || path.join(os.tmpdir(), "local-private-mcp-workbench-verification");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const child = spawn(process.execPath, [path.join(root, "scripts/capture-verification-evidence.mjs")], {
  cwd: root,
  env: { ...process.env, GOAL_SCRATCH: scratch },
  stdio: "inherit",
});

child.on("exit", (code) => process.exit(code ?? 1));