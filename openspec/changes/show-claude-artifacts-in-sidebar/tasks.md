# Tasks

## 1. Contracts

- [x] 1.1 Add `ThreadArtifactLink` in `packages/contracts/src/threadArtifact.ts` and export it. Verify with a schema test that decodes a valid link and rejects an empty URL or title.
- [x] 1.2 Add the optional `artifacts` array to `OrchestrationV2AppThread` and `OrchestrationV2ThreadShell`. Add the `thread.artifact.link` and `thread.artifact.unlink` commands and the `thread.artifact-synced` event. Verify that `vp run typecheck` passes and that a decode test shows a thread without `artifacts` still decodes.

## 2. Server: commands and projection

- [x] 2.1 Handle link (upsert by canonical URL, newest first, capped at 20) and unlink in `Orchestrator.ts`, and map both to `thread.artifact-synced`. Verify with Orchestrator tests covering insert, republish update, the 21st-entry eviction and unlink.
- [x] 2.2 Reduce the event in `ProjectionStore.ts`, persist it in `payload_json`, and copy `artifacts` onto the shell in `threadShellFromProjection` and the incremental shell path. Verify with a ProjectionStore test that the shell reflects link and unlink after a reload.
- [x] 2.3 ~~Add a `ThreadArtifactService`~~ Dropped during implementation: the reactor dispatches the two commands itself, and clients remove artifacts through the guarded orchestration dispatch RPC like every thread command, so a service would only wrap two dispatches. Verified by the reactor and client command tests.

## 3. Server: publish detection

- [x] 3.1 Add a pure parser that takes an `Artifact` `dynamic_tool` item and returns `{ kind: "publish", url, title } | { kind: "delete", url } | null`, implementing the title fallback, URL canonicalization and the ignored actions from the spec. Verify with unit tests built from recorded Claude `Artifact` tool results (publish, republish, delete, read, failed call, URL in a non-Artifact tool).
- [x] 3.2 Add `ThreadArtifactReactor` on `turn-item.updated`, ordered per thread, that calls the service only for completed items. Wire it into the server layer next to `PullRequestSyncReactor`. Verify with a reactor test that drains events and asserts the thread's artifacts.
- [x] 3.3 Replaced the hand-written replay fixture with a `ClaudeAdapterV2.test.ts` case: Claude SDK `tool_use` and `tool_result` frames for an `Artifact` publish go through the adapter, and the parser reads the resulting turn item. Replay fixtures are recorded from real sessions, and the replay harness does not run server reactors. Verified by the adapter test passing.

## 4. Wire budget

- [x] 4.1 Add an artifacts case to `apps/server/integration/transferBudgetV2.integration.test.ts`. Verify that `vp run test:perf:v2-wire` passes within budget.

## 5. Client runtime

- [x] 5.1 Add `artifacts` to the shell model in `packages/client-runtime/src/state/models.ts`, defaulting to `[]` in `presentThreadShell`, and add an `unlinkThreadArtifact` command with `createEnvironmentRpcCommand`. Verify with a models test for the default and a command test.

## 6. Web and desktop sidebar

- [x] 6.1 Add a `ThreadArtifactRows` component (title, relative publish time, open, remove) and an `artifactBadge` in `SidebarThreadRow.tsx` using `ThreadLinkBadge`, with remove gated by `permissionAtom`. Open with `useOpenLink(threadRef)`, passing the click event so Cmd-click and Ctrl-click go to the system browser. Verify with a browser test (`await using screen = await render(...)`) that covers the badge count, the hover list, removing, and opening: a panel tab when the link target is `"app"`, and the system browser when it is `"system"` or on a modifier click.
- [x] 6.2 Add web translation strings (badge label with a plural count, "Remove {title} from this thread", "Artifacts", and the open and remove failure toasts) and run `vp run i18n:generate`. Verify that `vp run i18n:check` passes.

## 6a. Open in the panel, and the thread details section

- [x] 6a.1 Open artifacts in the thread's browser panel regardless of the link setting, using the system browser on Cmd/Ctrl-click, without a panel, or when the panel fails (`useOpenThreadArtifact`). Verify with browser tests for each case.
- [x] 6a.2 Add an Artifacts section to the thread details panel (`ThreadArtifactsPanel`) sharing `ThreadArtifactList` with the sidebar hover card. Verify with browser tests that it lists, opens, removes, and hides while empty.

## 7. Mobile

- [x] 7.1 Show the artifact count on mobile thread rows (`features/threads/thread-list-v2-items.tsx`). Tapping it opens a native menu that lists each artifact (opens with `Linking.openURL`) and a Remove submenu, in place of a separate list in thread detail. Verify with unit tests for the menu actions.
- [x] 7.2 Add mobile translation strings. Verify that `vp run i18n:check` passes.

## 8. Docs

- [x] 8.1 Add a short note to `docs/user/` explaining that artifacts Claude publishes appear on the thread's sidebar row and open in the side browser panel or the system browser, following the link setting. Mention signing into claude.ai once in the panel, with a link to `browser-import.md`, and that removing one does not delete it on claude.ai. Verify that the page reads correctly in the user-docs voice.

## 9. Integration

- [ ] 9.1 Run `vp run check:changed`. Verify that it passes.
- [ ] 9.2 Run an integrated pass with `test-t3-app` on web, using a real Claude Code (Haiku) turn that publishes an artifact. Check that the badge appears live, the hover list works, the artifact opens in the side browser panel beside the chat once signed into claude.ai, Cmd-click opens the system browser, and removing it syncs to a second connected client. Repeat on mobile with `test-t3-mobile`.

## Workflow follow-up

- Archive the change after the PR is reviewed and merged.
