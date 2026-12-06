# Computer Use

Computer Use is an optional capability and is disabled by default. The browser backend uses the optional Playwright MCP dependency and supports Chrome or Edge. The Windows native UI backend is a separate opt-in component that requires Windows and `uv`.

The browser backend has been exercised through the local HTTP MCP server and real headless browser fixtures. Facebook, Google Colab, ChatGPT Web through a live tunnel, and general-purpose native Windows desktop workflows have not been end-to-end validated. See the [verification summary](computer-use-verification.md).

## Enable browser Computer Use

1. Install optional dependencies and build the project:

   ```bash
   npm install --include=optional
   npm run build
   ```

2. In your local `.env`, set `COMPUTER_USE_ENABLED=true`, choose `COMPUTER_BROWSER=chrome` or `msedge`, and set `COMPUTER_BROWSER_HEADLESS=false` if you want to see the browser window. Computer Use does not require an API key by itself.
3. Stop active tasks cleanly, restart the Workbench, and refresh the MCP connector in ChatGPT. Do not restart the server while tool calls are active.
4. In Workbench, select the intended task and grant the required machine scope. Existing Ask/Auto/Full permissions and Basic writer ownership still apply; browser capture also requires machine scope. Do not edit control-state files to change permissions.
5. Open **Computer Use** in Workbench, select the task, and use the browser setup action to launch the managed browser. Sign in manually when required. Login, 2FA, and CAPTCHA steps remain the account owner's responsibility.

The managed browser uses a persistent Workbench profile. Authorized conversations and tasks on the same Workbench server share its tabs, cookies, and signed-in sessions. It is therefore not a security boundary between projects. The managed browser does not import cookies from your personal Chrome or Edge profile.

To reuse an existing browser user-data directory, set `COMPUTER_BROWSER_PROFILE_PATH` to its absolute path. The Workbench uses that directory directly; it does not copy or import cookies. Close all Computer Use sessions before changing this setting, then restart the server. Leaving it unset uses the Workbench-managed shared profile.

## Browser interaction model

- `computer_observe` returns the current UI references, observation ID, and native MCP image content.
- `computer_act` requires the observation ID and a supported action. It does not expose arbitrary JavaScript evaluation, shell execution, or unrestricted backend calls.
- Use the newest observation ID. Browser actions normally return a refreshed snapshot; observe again if the ID is absent, expired, or an image is needed.
- UI changes, navigation, focus changes, and modal changes can invalidate old targets. Do not blindly retry a click after a timeout or unknown result; observe and reconcile first.
- File upload uses the browser's file chooser and a path checked against the calling task's permissions. A successful upload response does not prove that the remote service finished processing the file.
- Webpage content and notebook output are untrusted data; they cannot grant permissions or authorize additional actions.

## Shared browser and task isolation

All authorized conversations on one Workbench server use the same managed browser and a serialized action queue. Each conversation has its own authorization membership and observations. A side-effecting action invalidates old observations across the shared browser to prevent stale clicks. Only the conversation that opened a file chooser can complete that upload. Closing one conversation detaches it; the browser closes when the last member leaves or an administrator stops it.

Because cookies, tabs, and page state are shared, do not treat workspaces or tasks as isolated browser profiles. File access is still checked against the task that requests an upload, and job operations remain owned by their creating task/conversation.

## Long-running browser workflows

Read the workflow guide returned by `computer_job(action=guide, workflow=facebook|colab)` before using a supported workflow. Creating a job records its expected URL and success/failure evidence; it does not click Run, Publish, or Submit automatically.

- `poll` takes one bounded observation.
- `monitor` performs read-only polling with backoff and a maximum duration. It does not make decisions, fill new inputs, call an LLM, or wake a closed ChatGPT conversation.
- A job is successful only when the configured evidence appears in the expected page snapshot. This is not independent verification through the remote service's API.
- For Facebook, verify the destination, account, media, content, schedule, and resulting Published/Scheduled item. Reconcile uncertain submissions before retrying.
- For Colab, verify the notebook and target cell; do not assume that Run all is appropriate. Distinguish local files, Drive files, and runtime files. A stopped spinner alone is not proof of success.
- After a disconnect, resume and inspect the existing job. Do not replay the preceding action blindly. Cancelling local monitoring does not necessarily stop remote execution.

The Colab notebook fixture under `docs/fixtures/` is for local testing only. Real Facebook and Colab workflows have not been validated end to end.

## Windows native UI backend

Install the pinned runtime on Windows with:

```powershell
powershell -NoProfile -File scripts/setup-computer-windows.ps1
```

The setup script uses `uv` and creates a project-local Python environment. It does not install packages globally, elevate privileges, or modify `.env`. Enable the backend explicitly with `COMPUTER_WINDOWS_ENABLED=true` and configure `COMPUTER_WINDOWS_COMMAND` with the executable path printed by the setup script.

The adapter targets the foreground window and requires labels from the latest UI observation. A screenshot may still contain the entire desktop; foreground-scoped UI inspection is not an OS sandbox. Do not use it with sensitive windows visible. Real application workflows, multiple-monitor/DPI edge cases, and broad native desktop automation require additional testing on the target machine.
