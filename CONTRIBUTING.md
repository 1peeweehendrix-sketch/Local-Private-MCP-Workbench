# Contributing

Thanks for your interest in improving Local & Private MCP Workbench. Contributions are welcome through focused issues and pull requests.

## Before opening an issue

- Search existing issues and discussions to avoid duplicates.
- Include your operating system, Node.js version, relevant Workbench version/commit, and the smallest reproducible example.
- Remove API keys, access tokens, personal file paths, browser data, and other private information from logs and screenshots.
- For suspected security vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## Development setup

Requirements: Node.js 22+, npm, and Git. Optional features may require Chrome/Edge, Windows with `uv`, GitHub CLI, or Docker.

```bash
git clone https://github.com/1peeweehendrix-sketch/Local-Private-MCP-Workbench.git
cd Local-Private-MCP-Workbench
npm ci
npm run build
npm test
```

## Making changes

1. Create a focused branch from the default branch.
2. Keep each pull request limited to one concern where practical.
3. Add or update tests for behavior changes. Security-sensitive changes should include tests for both allowed and denied cases.
4. Update documentation when commands, configuration, permissions, or user-visible behavior change.
5. Run `npm run build` and the relevant tests; include the exact commands and results in your pull request.
6. Check `git diff --check` and ensure no local state, secrets, or generated files are included.

## Pull request expectations

A useful pull request includes:

- a clear problem statement and rationale;
- a concise description of implementation and user-visible effects;
- security and compatibility considerations;
- tests performed and any tests not run;
- screenshots or short recordings for UI changes, with private data removed.

Maintainers may request changes, narrow the scope, or decline changes that weaken security boundaries or are outside the project's direction. By submitting a contribution, you agree that it will be distributed under the repository's MIT License.
