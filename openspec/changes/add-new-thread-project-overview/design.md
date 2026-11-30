# Design

## Context

See proposal.md for why. The pieces this change builds on already exist:

- **New thread page.** In the draft hero state, `ChatView` centers the composer and renders `DraftHeroHeadline` in an absolutely positioned block above it (`bottom-full`). The headline shows the project heading and picker. Triage drafts swap in `TriageDraftHero`.
- **Open pull requests.** `pullRequests.list` takes `{ state: "open", projectId, limit }` and returns `PullRequestListEntry` rows (number, title, author, draft, checks, review decision, updated time) plus a `providers` summary that says whether the project's host is configured. The web wraps it in `usePullRequestList` (`apps/web/src/state/pullRequests.ts`), which keeps answers per environment and restores the last list while it refreshes.
- **Pull request to thread hand-off.** `usePullRequestHandoffs.startHandoff` (`components/pullRequest/usePullRequestActions.ts`) opens a draft, checks the pull request out with `usePreparePullRequestThreadAction` (worktree mode, bound to the draft's thread id), re-points a draft at the checkout, records `checkoutPullRequest` on the draft, and writes the task into the composer. The user then presses Send. On the first send, `useComposerSend` launches the thread with `bootstrap.createThread` on the checkout and calls `linkCheckoutPullRequest`.
- **Titles.** The client sends `titleSeed` (from the prompt) and the launch asks the server to generate a title. When a launch passes a real title and no `titleSeed`, `generateTitle` is false, and the Orchestrator keeps any non-placeholder title set before the first message (`hasTitleSetBeforeFirstMessage`). So `#42-Review` survives without a contract change.
- **Prompts.** `pullRequestDetail.logic.ts` holds the web hand-off builders (explain, fix findings, resolve conflicts) and the untrusted-data wording. Mobile has an equivalent "feedback" prompt that tells the agent to fetch the review threads itself.

## Goals / Non-Goals

**Goals:**

- One shared component and one hook for web and desktop, with no server or contract change.
- Reuse the existing checkout, launch and link steps instead of a parallel thread-creation path.
- Keep the overview cheap: one limited list request per project, served from the existing cache.

**Non-Goals:**

- Mobile. Its new task screen keeps its current layout. Its pull request screen keeps **Work on PR**.
- Other overview sections (issues, recent threads, branches). The component is named and placed so they can be added later, but none ship here.
- A server-side "start pull request task" service or MCP tool. Agents can already check out pull requests and launch threads through T3's tools, so this is a client shortcut over existing capabilities.
- Posting review results to the host.

## Decisions

### Place the overview inside the hero block, between heading and composer

`DraftHeroHeadline` keeps rendering the heading. `ChatView` renders a new `ProjectOverview` right after it, inside the same `bottom-full` block, so the composer stays where users expect it and the stack grows upward. The overview takes the composer's max width, caps its list at five rows, and is hidden on short viewports (the existing `max-height: 34rem` breakpoint, where the composer drops to the bottom) so it never covers the composer. It does not render for scratch or triage drafts, matching `DraftHeroHeadline`'s own branches.

_Alternative:_ a separate panel above the timeline outside the hero block. Rejected: the hero block already owns the empty-draft layout and its view transitions. A second positioned layer would fight it.

### Read the list through `usePullRequestList`

The overview calls `usePullRequestList([{ environmentId, input: { state: "open", projectId, limit: 6 } }])`. It shows five rows, and a sixth result means "more", so it shows **View all** linking to `/pull-requests?state=open&projectId=…&environmentId=…`. It sorts by `updatedAt` descending. Visibility comes from the result:

- `providers` empty: the repository has no supported host, so the overview renders nothing.
- A provider with `configured: false`, or an `errors` entry for the project: one muted line with **Retry** and a link to Source control settings.
- Pending with no cached answer: a two-row skeleton from the existing `PullRequestListGhost` styling.

There is no polling. The list refreshes when the page mounts, through the hook's normal behavior, and on **Retry**.

_Alternative:_ a new lightweight "open PR count" RPC. Rejected: it adds wire surface for a list the server already serves, cached, with a limit.

### Rows reuse the Pull requests page's look

Each row reuses `PullRequestRowGlyph` (state and draft glyph), the checks and review-decision indicators, and the row classes from `PullRequestRow`, at a denser size, inside a bordered surface using existing `ui` tokens. Clicking a row (or Enter) opens a `Menu` from `components/ui/menu` with **Review**, **Address feedback**, a separator, and **Open pull request**. The last one opens the pull request in the thread's right panel, as linked pull requests do. The overview never restyles `ui` exports (`shadcn/no-restyle`). It composes them.

### One hook runs a pull request task end to end

`useStartPullRequestTask({ environmentId, projectId, workspaceRoot })` returns `{ pending, start(entry, kind) }`, where `kind` is `"review" | "address-feedback"`. `start`:

1. Returns early if a task is already pending (one at a time, like `startHandoff`).
2. Shows a loading toast. Dismissing it before the send sets a cancel flag that every later step checks.
3. Snapshots the page draft's provider, model and permission mode, as the composer would resolve them for a send from this draft. The page draft's text is not read or cleared.
4. Opens a fresh draft for the project (`useNewThreadHandler`), runs `prepareThread.run({ reference: entry.url, mode: "worktree", threadId })`, and re-points the draft at the returned branch and worktree. These are the same calls `startHandoff` makes. Factor those three steps out of `startHandoff` into a shared `checkoutPullRequestIntoDraft` so both paths keep one implementation.
5. Records `checkoutPullRequest` on the draft, and records a fixed `title` (below).
6. If `isOnPullRequestHead` is false, writes the task into the draft's composer, navigates to the draft, and shows the existing `offHeadPullRequestCheckoutToast`. It stops without sending.
7. Otherwise calls `startThreadTurn` with `bootstrap.createThread` (project, fixed title, model, permission mode, default interaction mode, branch, worktree path) and no `titleSeed`. The message text is the task, and its context holds the pull request reference chip built with `buildPullRequestContext` and `buildMessageContext`, as hand-offs attach today. It then links the pull request to the thread with `usePullRequestLinking(...).changeLink(threadRef, url, true)` (best effort, like `linkCheckoutPullRequest`) and navigates to the thread route.
8. If the send fails, it writes the task into the draft, navigates to it, and shows an error toast. The user can press Send to retry.

_Alternative:_ reuse `startHandoff` as-is, then programmatically trigger the composer's Send. Rejected: the send pipeline lives in `ChatView`/`useComposerSend` and belongs to the thread on screen. Driving it from the overview would couple two drafts' lifecycles and race the route change.

### Fixed titles travel on the draft, so the fallback keeps them

Add an optional `title` to `DraftSessionState` and its persisted schema, set through `setDraftThreadContext` next to `checkoutPullRequest`. The hook uses it directly when it sends. In the fallback paths, the user sends from the composer, and `useComposerSend` uses `draft.title` as `createThread.title` and omits `titleSeed` when it is set. Generation is then off, and the server keeps the title. The draft's header shows `draft.title` when present, so the user sees `#42-Review` before sending. Titles are built by one helper: `pullRequestTaskThreadTitle(number, kind)` returns `#42-Review` or `#42-Address-Feedback`. The format is fixed and not translated, because it is a thread name the user asked for verbatim.

### Prompts live beside the existing hand-off builders

Add `buildReviewPullRequestTask` and `buildAddressFeedbackTask` to `pullRequestDetail.logic.ts`. They take a list entry's fields (number, title, url, head and base branch), not a full `PullRequestDetail`, so the overview never needs a detail request. Both use the host's terminology (`terminologyForUrl`) and the existing untrusted-data sentence.

- **Review:** the agent is on the pull request's branch in its own worktree. It reads the description, discussion and full diff against the base, and verifies each finding in the code. It must not change files, commit, or post to the host. It replies with a Markdown table with the columns Severity, Location, Finding and Suggested fix, sorted Mandatory, Recommended, Minor, and says so plainly when it finds nothing.
- **Address feedback:** adapted from mobile's "feedback" prompt. The agent fetches the latest unresolved review threads and failing checks with T3's pull request tools, skips resolved ones, verifies each before changing code, keeps fixes focused, and runs the relevant checks.

_Alternative:_ reuse `buildFixFindingsHandoff`, which embeds the review threads it is given. Rejected for the overview: it needs a `PullRequestDetail` per click, which is an extra host round trip. The agent's own pull request tools return fresher data at run time.

### Permissions gate the actions, not the list

Review and Address feedback need `AuthSourceControlWriteScope` (checkout) and `AuthOrchestrationOperateScope` (worktree thread), the same scopes `startHandoff` checks. The menu items read them through the existing permission atoms. When either is missing, the items are disabled with a short reason. The server stays authoritative.

### Surfaces

- **Web (app.t3.codes and `t3`) and desktop:** one React component. No Electron IPC is needed.
- **Mobile:** not in this change.
- **Remote, relay and tunnel:** everything goes through the project's environment connection, so a remote project lists and checks out on its own machine. A draft's environment comes from its project, so multi-environment needs no extra routing.
- **Agent providers:** independent of the provider. The task is plain text.
- **Source control hosts:** any host that implements the pull request list and checkout. The menu uses the host's term (PR or MR) where it shows one. The titles keep `#` as specified.
- **Entry points:** the new thread page only. No command palette entry or keybinding, because the Pull requests page and its palette commands already cover browsing.

## Risks / Trade-offs

- [Every new thread page in a hosted project issues a host list request, which can hit rate limits] → limit 6, the existing per-environment cache, and no polling. The request is the same one the Pull requests page makes.
- [The overview pushes the hero heading up on small windows] → five rows at most, and hidden below the 34rem height breakpoint.
- [Auto-send uses whatever model the page shows, which may surprise a user who never looked] → it is the model a normal send from that page would use. The thread opens immediately, so the user can stop the run.
- [Each Review creates a worktree] → that is what the user asked for (the agent can run code). Worktrees follow the existing cleanup in Settings → Worktrees.
- [The checkout runs the project's setup script before the agent starts] → same as every pull request checkout today. The progress toast stays until the send.
- [Untrusted pull request text in prompts] → only number, title, URL and branch names go into the prompt, marked as untrusted. Review bodies are fetched by the agent's tools at run time, not embedded.

## Migration Plan

No migration is needed. The new draft `title` field is optional in the persisted draft schema, so stored drafts decode unchanged. Rollback is a client revert. No server state is added.
