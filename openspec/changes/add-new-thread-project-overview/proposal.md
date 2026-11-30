# Proposal

## Why

A new thread on a project offers only an empty composer, so starting routine pull request work means leaving for the Pull requests page, finding the pull request, and walking through a hand-off. Reviewing a teammate's pull request and addressing feedback on one's own are the most common ways to start work in a hosted repository. The new thread page is where that work begins, so it should show the project's open pull requests and start either task in one click.

## What Changes

- On web and desktop, the new thread page for a project with a hosted repository shows a project overview between the project heading and the composer. Its first and only section in this change is a summary of the project's open pull requests: the newest few, with each one's number, title, author, draft state, checks and review decision, and a link to the full list on the Pull requests page.
- Clicking a pull request in the summary offers **Review** and **Address feedback**. Either one checks the pull request out in its own worktree, creates a new thread on that checkout, links the pull request to the thread, and sends the task right away with the provider, model and permission mode chosen in the new thread page's composer.
- **Review** asks the agent to review the pull request without changing code or posting to the host, and to report its findings as a table sorted by severity: mandatory, recommended, then minor.
- **Address feedback** asks the agent to fix the pull request's unresolved review feedback and failing checks, verifying each before changing code.
- The new threads get fixed titles that are not regenerated: `#{number}-Review` and `#{number}-Address-Feedback`.
- When the checkout does not land on the pull request's head, or the send fails, nothing is sent: the new thread opens as a draft on the checkout with the task in its composer, so the user decides.
- The overview follows the current web UI primitives and the Pull requests page's row styling. New strings are translated.
- Mobile is out of scope for this change. It keeps **Work on PR** on its pull request screen; an overview on mobile's new task screen is a follow-up.

## Capabilities

### New Capabilities

- `project-overview`: the overview a project's new thread page shows above the composer, starting with the open pull request summary and its one-click Review and Address feedback threads.

### Modified Capabilities

None. No specs exist yet under `openspec/specs/`.

## Impact

- **Web and desktop** (`apps/web`): a new overview component rendered by `DraftHeroHeadline`/`ChatView` in the draft hero state; a hook that runs a pull request task (checkout, thread launch with a fixed title, pull request link, navigation), built on `usePreparePullRequestThreadAction`, `startThreadTurn` and the existing checkout link step; Review and Address feedback prompt builders beside the existing hand-off builders in `components/pullRequest/pullRequestDetail.logic.ts`.
- **Contracts and server**: no wire change. The overview reads `pullRequests.list` with `state: "open"` and the project's id; checkout uses the existing prepare pull request thread RPC; the thread launch already keeps a title set before the first message when it is not asked to generate one.
- **Performance**: one small, limited list request per project, served from the existing pull request list cache when the user returns to the page; no polling and no new websocket payloads.
- **Permissions**: Review and Address feedback require source control write and orchestration operate scopes, like the existing checkout hand-offs. Without them the list still shows and the actions are unavailable.
- **Providers**: the actions work with any agent provider. The summary works on every source control host that implements the pull request list.
- **i18n**: new strings in `apps/web/src/i18n/translations`.
- **Docs**: a short section in `docs/user/source-control.md`.
