# Computer Use verification summary

Last reviewed: 2026-12-06

This document distinguishes automated test coverage from real-world workflows that have not been validated. A passing test suite is not a claim that every browser or desktop application works.

## Browser backend

The browser backend has been tested through the local HTTP MCP server using real Chrome/Edge headless instances and controlled fixtures. Coverage includes:

- session creation, reuse, close, restart, and cleanup;
- browser navigation, observation IDs, stale-target rejection, and changed-page guards;
- text entry, selection, keyboard input, scrolling, and bounded repeated actions;
- file chooser ownership and permission-checked upload paths;
- shared-browser membership across conversations and workspaces, with serialized actions;
- timeout/unknown outcomes, lost responses, Stop behavior, and no blind replay;
- task permissions, writer ownership, and isolation of job ownership.

These tests validate the Workbench adapter and controlled browser fixtures. They do not establish successful operation on every third-party website.

## Windows native UI backend

The Windows CI workflow validates the pinned runtime setup, MCP handshake/schema, response parsing, adapter behavior, and permission/error handling with controlled test data and mocked UI state. The suite does not interact with a user's real desktop or prove that arbitrary native applications can be controlled successfully.

Before relying on the Windows backend for a production workflow, test it on the intended Windows version, application, display scaling, and monitor layout. Keep sensitive windows out of view: screenshots may include the full desktop even when UI-tree inspection is scoped to the foreground window.

## Not yet validated end to end

- ChatGPT Web connected to a live Workbench tunnel for a complete Computer Use workflow;
- real Facebook publishing or scheduling;
- real Google Colab notebook execution and artifact retrieval;
- general-purpose native Windows desktop workflows across arbitrary applications;
- all DPI, multi-monitor, modal-dialog, and focus-recovery combinations.

## Reproducing automated checks

On a supported development environment, run:

```bash
npm run build
npm run test:computer
npm run test:computer:windows
npm run test:multimodal
npm test
```

`npm run test:computer:windows` validates the Windows adapter contract and test fixtures. It is not a substitute for testing the native backend on a real Windows desktop.
