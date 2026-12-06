# Repository guidance for coding agents

## Project overview

This repository contains the Local & Private MCP Workbench, a local-first MCP server and development UI. The backend is TypeScript under `src/`; the frontend is under `public/ui/`.

## Working practices

- Read the relevant implementation and tests before changing behavior.
- Keep changes scoped; do not modify user data, local runtime state, `.env`, or generated files.
- Use `npm ci` for a clean dependency install.
- Run `npm run build` and the most relevant test script for the change. Run `npm test` for broad regression coverage when practical.
- Add or update tests for behavior changes, permission boundaries, and error paths.
- Preserve secure defaults: loopback binding, explicit approvals, disabled optional backends, and no secrets in logs or examples.
- Do not weaken authentication, authorization, path validation, or workspace isolation to make a test pass.
- Never commit credentials, local machine paths, runtime state, browser profiles, logs, or generated artifacts.
- Keep documentation accurate about tested behavior and known limitations.

## Pull requests

Follow [CONTRIBUTING.md](CONTRIBUTING.md). Explain the problem, the behavior change, security implications, and tests run.
