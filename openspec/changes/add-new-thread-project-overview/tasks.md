# Tasks

## 1. Task prompts and titles

- [x] 1.1 Add `pullRequestTaskThreadTitle(number, kind)` returning `#42-Review` or `#42-Address-Feedback`, and `buildReviewPullRequestTask` / `buildAddressFeedbackTask` in `apps/web/src/components/pullRequest/pullRequestDetail.logic.ts`. Both take list-entry fields, use the host's terminology and mark pull request text as untrusted. The review asks for a Severity / Location / Finding / Suggested fix table sorted Mandatory, Recommended, Minor, with no code changes and nothing posted. Verify with `pullRequestDetail.logic.test.ts` cases for both titles, the review's severity order and no-change instruction, the untrusted-data line, and GitLab terminology.

## 2. Fixed draft titles

- [x] 2.1 Add an optional `title` to `DraftSessionState` and the persisted draft schema in `apps/web/src/composerDraftStore.ts`, settable through `setDraftThreadContext`. Verify with a `composerDraftStore.test.ts` case that sets, persists, restores and clears it, and that a stored draft without it still decodes.
- [x] 2.2 In `useComposerSend`, when the draft has a `title`, launch with it as `createThread.title` and omit `titleSeed`. Show `draft.title` in the draft's header when present. Verify with a test that the launch request carries `title: "#42-Review"` and `generateTitle: false`, and an Orchestrator or runtime-layer test showing a thread launched that way keeps `#42-Review` after its first run completes.

## 3. Starting a pull request task

- [x] 3.1 Factor the open-draft, prepare-checkout and re-point steps out of `usePullRequestHandoffs.startHandoff` into a shared `checkoutPullRequestIntoDraft`, with no behavior change. Verify that `usePullRequestActions.browser.test.tsx` and `ThreadDetailsPrRow.browser.test.tsx` still pass.
- [x] 3.2 Add `useStartPullRequestTask` and a one-shot composer auto-submit per design.md: one task at a time, a cancellable progress toast, checkout into a worktree draft through `checkoutPullRequestIntoDraft`, the fixed title, the page's permission mode and the task (prompt and pull request chip) on that draft, then a queued submit that the draft's `ChatComposer` performs once it can send. Verify with a hook browser test that `start(entry, "review")` prepares a worktree checkout, leaves the titled draft with `checkoutPullRequest`, the review prompt and chip, carries the page's permission mode, queues the submit, and leaves the page draft's typed text untouched; and with a ChatView browser test that a queued draft sends by itself, launching on its existing worktree with its title and no title generation.
- [x] 3.3 Implement the fallbacks: a checkout failure creates nothing and shows an error; an off-head checkout or a failed send opens the titled draft with the task in its composer and the matching notice; cancelling before the send creates nothing. Verify with browser test cases for checkout failure, off-head, send failure, cancel, and a second `start` while one is pending.

## 4. Project overview on the new thread page

- [x] 4.1 Add `ProjectOverview` with an open pull request summary (`apps/web/src/components/chat/ProjectOverview.tsx`). It reads `usePullRequestList` with `state: "open"`, the project id and `limit: 6`, shows up to five rows sorted by update time, and links **View all** to `/pull-requests` scoped to the project. It hides when the project has no supported host, shows a short not-connected or error line with Retry and a settings link, and a two-row skeleton while first loading. Rows reuse the Pull requests page glyphs and indicators and existing `ui` primitives, with no restyled `ui` exports. Verify with a browser test (`await using screen = await render(...)`) covering rows and order, the View all link at six results, the empty message, the hidden case with no providers, the not-connected line, and Retry.
- [x] 4.2 Add the row menu: Review, Address feedback, and Open pull request (opens it in the right panel). Gate the first two on the source control write and orchestration operate scopes, showing a reason when disabled. Verify with browser tests that the menu calls `useStartPullRequestTask` with the right kind, that Open pull request opens the right panel, and that the actions are disabled without the scopes while the list still shows.
- [x] 4.3 Render `ProjectOverview` in `ChatView`'s draft hero block, after `DraftHeroHeadline` and before the composer, only for project drafts that are not scratch or triage, and hidden at the `max-height: 34rem` breakpoint. Verify with a ChatView browser test that the overview appears for a project draft, is absent for a scratch draft and a triage draft, and disappears once the thread has a message.
- [x] 4.4 Add the web strings and run `vp run i18n:generate`. Verify that `vp run i18n:check` passes.
- [x] 4.5 Add a short "Start from the new thread page" section to `docs/user/source-control.md`. It covers what the overview lists, what Review and Address feedback do, that they check out a worktree and start right away with the page's model, the thread titles, and what happens when the branch differs from the pull request. Verify that the page reads correctly in the user-docs voice and makes no existing paragraph inaccurate.

## 5. Integration

- [x] 5.1 Run `vp run check:changed` and the touched test files with `vp test run`. Verify that both pass.
  - Format, lint, knip and React Compiler pass, and every test this change adds or touches passes. Still failing, outside this change: 7 type errors in the artifacts tests (`runtimeLayer.test.ts`, `threadArtifacts.test.ts` from `61c231a736`), the ChatView `rightPanelOpen` shortcut test (fails on `develop` without this change), and 3 server tests that need `node:sqlite` `StatementSync.stat`, missing from this machine's Node 22.
- [x] 5.2 Rebuild and restart the running desktop dev app (`vp run --filter t3 build` so Electron restarts on the new server bundle; web changes hot-reload). Commit to `develop`. Verify that the new thread page of a hosted project shows the open pull request summary, then hand the feature list to the developer for UI testing.

## Workflow follow-up

- The developer UI-tests on desktop and web. Push `develop` only after they approve.
- Mobile overview on the new task screen is a separate follow-up change.
- Archive the change after approval.
