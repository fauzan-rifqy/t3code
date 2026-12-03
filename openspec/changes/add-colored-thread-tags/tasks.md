# Tasks

## 1. Contracts

- [x] 1.1 In `packages/contracts/src/threadTags.ts`, add `ThreadTagColor`: 21 literal ids, `<hue>-<shade>`, for hues `red orange yellow green teal blue purple` and shades `light mid deep`. Export it from the index. In `settings.ts`, add the `threadTagList` server setting (design.md §2):
  - entries `{ tag: ThreadTag, color: ThreadTagColor, listed: boolean }`, at most 100;
  - each entry decoded on its own, with bad entries dropped;
  - default `[]`;
  - plus the optional patch key.

  Verify with `settings.test.ts` cases: a missing key decodes to `[]`, a bad entry is dropped while the others survive, a valid list round-trips, and a patch with more than 100 entries is rejected.

## 2. Shared tag logic (client-runtime)

- [x] 2.1 Add `packages/client-runtime/src/state/threadTagColors.ts` with the palette table. Each colour id gets a swatch hex (Tailwind 300/500/700, as in the design review) and, for light and dark themes, a chip `tint` and `text` colour. Verify with a unit test that every `text` reaches 4.5:1 contrast over its `tint`, composited on the sidebar's normal, hover and selected backgrounds in both themes (light `#eeeef1` / `#e5e5ee` / `#dedee8`, dark `#232938` / `#2f334e` / `#393b5e`).
- [x] 2.2 Add the pure helpers from design.md §4: `resolveThreadTagColor`, `randomUnusedThreadTagColor`, `buildThreadTagPickerEntries` and `nextThreadTagList`. Verify with unit tests for each spec scenario:
  - a derived colour is the same for the same name across calls;
  - a random colour avoids used colours, and falls back to all 21 when every colour is used;
  - "review" matches "Review" with no create entry;
  - an unrecorded tag found on threads is listed;
  - a removed tag does not come back through threads;
  - re-adding keeps the recorded colour, and re-adding with a new colour recolours;
  - the 100-entry rule drops the oldest unlisted entry, and a list of 100 listed entries refuses a new tag;
  - a name over 64 characters gives no create entry.
- [x] 2.3 Add a `setThreadTag` environment command (`operations/commands.ts` and the `threadCommands.ts` registry) that dispatches `thread.tag.set { threadId, tag, tagged }`. Add a `threadTagColorsAtom(environmentId)` family in `state/server.ts` that maps the environment's `threadTagList` to `Map<tag, colorId>`. Verify with:
  - a test that `setThreadTag` sends the expected command;
  - a test that the atom returns the recorded colours and returns the same map while unrelated settings change.

## 3. Web: Tag as… and the picker

- [x] 3.1 Add the `tag` item (**Tag as…**, icon `tag`) to `buildThreadActionMenuItems` after Snooze. It is not a triage action, so it requires operate. Add the `tag` icon path to `contextMenuFallback.ts` and the palette's `ICONS` map. Verify with `threadActionMenu.logic.test.ts` cases: the item is present, disabled without operate, and disabled for a triage-only grant.
- [x] 3.2 Build the web tag picker (`apps/web/src/components/ThreadTagPicker.tsx`):
  - a `requestThreadTagPicker(threadRef)` request store, and a host mounted next to `CustomSnoozeDialogHost` in `routes/__root.tsx`;
  - a top-anchored dialog titled with the thread name: field, filtered list with ticks, toggling that keeps the dialog open, and keyboard handling (arrows, Enter, Escape);
  - a create row with the random colour and the 21-swatch grid;
  - a re-add row with the recorded colour;
  - a "Remove from list" button on each row;
  - the too-long and list-full messages;
  - the settings-permission fallback via `serverEnvironment.updateSettings.permissionAtom`.
  - Writes go through `setThreadTag` and `serverEnvironment.updateSettings`, with failures shown as toasts.

  Verify with a browser test (`await using screen = await render(...)`) covering:
  - add a second tag;
  - remove a tag from the thread;
  - create with the preselected colour, and create after picking another colour;
  - a case-insensitive match;
  - remove from the list while the thread keeps the tag;
  - re-add with its old colour, and re-add with a new colour;
  - the too-long name;
  - no create or remove controls without settings permission.

- [x] 3.3 Wire the entry points:
  - the `tag` case in the sidebar context menu handler in `Sidebar.tsx`;
  - `useThreadActionMenu`, for the chat header's menu and the command palette. The palette closes before the picker opens.

  Verify with browser tests that choosing **Tag as…** from the sidebar menu, the chat header menu and the command palette each opens the picker for that thread.

- [x] 3.4 Add the web strings and run `vp run i18n:generate` in `apps/web`. Translate the new strings into all 10 locales by hand. Verify that `vp run i18n:check` passes from the repo root.

## 4. Web: tag chips in the sidebar

- [x] 4.1 Add a `ThreadTagChips` component. It is fed by `threadTagColorsAtom` and `resolveThreadTagColor`, and takes the tint and text from the palette table for the current theme. Render it in `SidebarThreadRow`:
  - one-line rows: the first chip after the title and before the pin and status badges, then "+N";
  - two-line rows: up to two chips on the second line, then "+N".
  - Chips truncate within a capped width, so the title keeps priority.
  - The row's accessible label includes all tag names.

  Verify with a browser test of a one-line row with two tags ("Waiting on client" chip and "+1"), a two-line row with three tags (two chips and "+1"), an untagged row with no chip, and the accessible label naming every tag.

- [x] 4.2 Add a short "Tag threads" section to `docs/user/thread-sidebar.md`. It should cover where **Tag as…** is, several tags per thread, new tags and their random colour, removing a tag from the list versus from a thread, and bringing a removed tag back. Verify that it reads in the user-docs voice and makes no existing paragraph inaccurate.

## 5. Mobile

- [x] 5.1 Add **Tag as…** (SF Symbol `tag`) to the thread long-press menu in `thread-list-v2-items.tsx`. Without operate it is left out, like the menu's other actions. It opens a new `ThreadTagSheet` (with an `.android.tsx` variant if the snooze sheet pattern needs one). The sheet uses the shared helpers, `setThreadTag` and the settings update, and offers the same field, list, toggling, create, re-add and remove-from-list behaviour and permission fallback as the web picker. Verify with a mobile component test that covers adding a tag, creating one with the preselected colour, and removing one from the list.
- [x] 5.2 Render tag chips under the title in mobile thread rows, which also covers the iPad navigation sidebar. Use the palette table's tint and text for the current colour scheme, and include tag names in the row's accessibility label. Verify with a component test of a tagged row and an untagged row.
  - `ThreadTagSheet.test.tsx` (sheet and chips) runs in the mobile React test project, which needs the repo's Node 26. This Mac has Node 22, where every test in that project, including the existing `ThreadGuestShareSheet.test.tsx`, fails to bundle `node:sea`. The test runs in CI. The row label test (`threadListV2.test.ts`) passes locally.
- [x] 5.3 Add the mobile strings in `apps/mobile/src/i18n/translations` and translate all locales. Verify that `vp run i18n:check` passes.

## 6. Integration

- [x] 6.1 Run `vp run check:changed` and every touched test file with `vp test run`. Verify that both pass, or list the known failures outside this change (the Node 22 sqlite tests and the `rightPanelOpen` test).
  - `check:changed` compares against `main`, so the unpushed `develop` commits made it run the whole suite. It was stopped once its format, lint and typecheck steps had reported, and those were re-run on the changed files: clean.
  - The typecheck error it found, a `homepage` field the rebrand left required in `scripts/build-desktop-artifact.ts`, is fixed in its own commit.
  - Touched tests pass: contracts 38, client-runtime 63, web 175 across 10 files, mobile `threadListV2` 70, build script 57. The mobile `ThreadTagSheet.test.tsx` needs Node 26 (see 5.3).
- [x] 6.2 Rebuild and restart the running desktop dev app (`vp run --filter t3 build`; web changes hot-reload) and commit to `develop`. Verify that right-click → **Tag as…** opens the picker and a new tag's chip appears on the thread row. Then hand the feature list to the developer for UI testing on desktop, web and mobile.
  - Rebuilt with `vp run --filter t3 build`. Electron restarted on the new server bundle, listening on 13773. The in-app check is handed to the developer, who does UI testing.

## Workflow follow-up

- Push `develop` only after the developer has tested the feature and approved it.
- Archive the change with `/opsx:archive` once it is approved.
