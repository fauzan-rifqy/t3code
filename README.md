<h1 align="center">Ofiniti Code</h1>

<p align="center">One fast interface for the coding agents on your machine.</p>

Ofiniti Code runs the coding agents on your machine and gives them one interface. Start a thread at your desk, then approve the next step from your phone.

It works with Claude Code, Codex, Cursor, OpenCode, Grok Build, Antigravity, Kiro, Pi, Muse Code, fx, and any [ACP](./docs/user/providers-acp.md) agent. If an agent is set up on your computer, Ofiniti Code can control it.

## What you get

- **Your subscriptions.** Ofiniti Code does not resell tokens. It drives the agents you are already signed in to.
- **Every agent in one place.** Change models in the middle of a thread. Let Claude hand a task to Codex.
- **Desktop, web, and phone.** One server, and every client shows the same threads.
- **Remote ready.** Run agents on any machine. Connect over your local network, Tailscale, or SSH ([remote access](./docs/user/remote-access.md)).
- **Git built in.** Each thread can work in its own worktree. Review the diff, then commit, push, and open a pull request with one button.
- **Fast.** Performance is a feature here. We measure it, and we treat a dropped frame as a bug.

## Install

There are no public downloads. Build and run Ofiniti Code from this repository with the [development runbook](./docs/operations/00_development.md#first-checkout).

### Sign in to an agent

Ofiniti Code needs one agent that is installed and signed in. For example, install [Claude Code](https://claude.com/product/claude-code) and run `claude auth login`, or install [Codex CLI](https://developers.openai.com/codex/cli) and run `codex login`.

[Provider setup](./docs/user/install.md#providers) has the steps for each agent.

## Documentation

- [Install and first run](./docs/user/install.md)
- [Remote access from a phone or another machine](./docs/user/remote-access.md)
- [Permission modes](./docs/user/permission-modes.md)
- [Source control](./docs/user/source-control.md)
- [Connect outside agents over MCP](./docs/user/outside-agents.md)
- [FAQ](./docs/user/faq.md)

[All docs](./docs/README.md) has the full list.

## Contributing

Read [AGENTS.md](./AGENTS.md) and the [development runbook](./docs/operations/00_development.md#first-checkout) before you change code. The [architecture overview](./docs/internals/01_architecture.md) explains how it works.

## Origin and license

Ofiniti Code is based on the T3 Code source code. It is not affiliated with or endorsed by T3 Tools, Inc.

The source code is licensed under the [MIT License](./LICENSE), which keeps the original copyright notice. See [TRADEMARK.md](./TRADEMARK.md) for names and marks.
