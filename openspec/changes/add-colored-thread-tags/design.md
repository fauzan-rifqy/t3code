# Design

## Context

See proposal.md for the motivation and specs/thread-tags/spec.md for the required behaviour.

What exists today:

- **Tags on threads.** `Thread.tags` (`packages/contracts/src/orchestrationV2.ts`) is a list of strings. The rule for a tag is `ThreadTag` in `threadTags.ts`: trimmed, 1–64 characters, one line, matched by exact spelling. The server applies `thread.tag.set { threadId, tag, tagged }` in `Orchestrator.ts` and emits `thread.tags-updated`. Clients already project that event into thread shells without bumping `updatedAt`.
- **Nobody sets tags yet.** No web or mobile code dispatches `thread.tag.set`. The only consumer is the "hide tagged threads while recording" filter: `hiddenThreadTags` / `hideTaggedThreads` settings and `client-runtime/src/state/threadTagFilter.ts`.
- **One shared thread menu.** `buildThreadActionMenuItems` (`apps/web/src/components/threadActionMenu.logic.ts`) feeds three entry points:
  - the sidebar's right-click menu (`Sidebar.tsx`);
  - the chat header's menu and the command palette's thread actions, both through `useThreadActionMenu`.
  - Items are `ContextMenuItem`s, rendered natively on desktop and by `contextMenuFallback.ts` on web. Neither can host a text field.
- **A precedent for menu-launched dialogs.** Snooze → **Custom…** opens `CustomSnoozeDialog` through a promise-returning request store whose host is mounted in `routes/__root.tsx`. Mobile has the matching `CustomSnoozeSheet`. Mobile thread rows (`thread-list-v2-items.tsx`) build their long-press menu from `MenuAction`s.
- **Different scopes guard the two writes.** Server settings writes need `settings:write`. Thread commands need `orchestration:operate`. A client can hold the second without the first.

## Goals / Non-Goals

**Goals:**

- Reuse the existing tag storage and command. No new orchestration commands, events or projections.
- Put the tag list and colour logic in `packages/client-runtime` once, so web and mobile behave the same.
- Keep the sidebar cheap: one memoised lookup per environment, no per-row subscriptions to settings, no animation.

**Non-Goals:**

- Renaming a tag, or a Settings page that manages the tag list.
- A keybinding for **Tag as…** (it can be added later as an unbound `thread.tag` command).
- Changing provider adapters. Tags are thread metadata, and no provider sees or sets them.

## Decisions

### 1. Tag identity stays the exact name string

A tag is its trimmed name, as the server already stores it.

- **Alternative: tag entities with ids, so names could be renamed.** Rejected. It needs a migration of existing `tags` arrays and breaks the hidden-tags filter, which matches by name. Renaming is a non-goal.
- **Typed text vs. existing tags.** The picker matches typed text against tags ignoring case, so "review" finds "Review" instead of creating a near-duplicate. What it sends to the server is always an existing tag's exact spelling, or the new name as typed.

### 2. The tag list is a server setting, per environment

A new settings key, `threadTagList`, holds `ReadonlyArray<{ tag: ThreadTag; color: ThreadTagColor; listed: boolean }>`. It defaults to `[]` and allows at most 100 entries. The patch schema gets the same key as an optional field.

- **Decoding.** Each entry decodes on its own and a bad entry is dropped, following `hiddenThreadTags`, so a hand edit cannot reset all settings.
- **Why `listed`.** A tag removed from the list keeps its row with `listed: false`. That preserves its colour for threads that still carry it, and stops it coming back through the "found on threads" rule.
- **Alternative: browser or device storage.** Rejected. Tags must look the same on every device and connection mode.
- **Alternative: an orchestration-level tag registry with its own commands.** Rejected for now. It would make each entry an atomic update and avoid the settings scope, but it adds a command, an event, a projection and a migration for a list of at most 100 small items.
- **Alternative: storing the colour inside each thread's tag.** Rejected. It changes the stored shape that older clients and the hidden-tags filter read.

**How the list is written.** Settings patches replace the whole array. The client builds the next array from the environment's live settings at the moment of the write. When a create would pass 100 entries, the oldest `listed: false` entry is dropped first. If every entry is listed, the picker refuses and says the list is full.

### 3. Colour ids in contracts, colour values in client-runtime

- **Ids.** `ThreadTagColor` in `packages/contracts/src/threadTags.ts` is a literal set of 21 ids, `<hue>-<shade>`:
  - hues: `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple`;
  - shades: `light`, `mid`, `deep`.
- **Values.** The values live in `packages/client-runtime/src/state/threadTagColors.ts`, one entry per id:
  - a swatch hex, the Tailwind 300/500/700 values shown in the design review;
  - for each of the light and dark themes, a chip `tint` and a chip `text` colour.
- **Why explicit pairs.** Mobile (React Native) cannot use CSS `color-mix`. Explicit pairs also let a unit test check that each `text` reaches 4.5:1 contrast over its `tint`, composited on the sidebar's normal, hover and selected backgrounds in both themes. The web passes the pair as inline CSS variables on the chip, so no 42 utility classes are generated.

### 4. Colour rules are pure functions in client-runtime

`threadTagColors.ts` (or a sibling `threadTagList.ts`) exports pure helpers:

- **`resolveThreadTagColor(tag, list)`.** Returns the recorded colour, or a derived one: an FNV-1a 32-bit hash of the exact tag string, modulo 21. The derived colour is the same on every client.
- **`randomUnusedThreadTagColor(list, random)`.** Picks uniformly among colours used by no listed tag, or among all 21 if every colour is used.
- **`buildThreadTagPickerEntries(list, threadTagsInEnvironment, query)`.** Returns:
  - the listed tags, plus unrecorded tags found on threads, minus `listed: false` tags;
  - filtered by the query, ignoring case;
  - plus a create or re-add entry when no visible tag matches the query, ignoring case.
- **`nextThreadTagList(list, change)`.** Applies create, re-add, remove-from-list and recolour, including the 100-entry rule.

The picker rolls the random colour once per opening and reuses it for any new name until the user picks one. That way, typing does not flicker through colours.

### 5. One picker opened by a single menu item, not a native submenu

`buildThreadActionMenuItems` gains a `tag` item, **Tag as…** with a `tag` icon, placed after Snooze in the triage group. Choosing it calls `requestThreadTagPicker(threadRef)`. That is a request store and host on the `CustomSnoozeDialog` pattern, mounted next to it in `__root.tsx`.

- **Why not a native submenu.** A native submenu listing the tags plus **New tag…** would be one click faster for existing tags. But it cannot hold the text field or the per-row "remove from list" control the request calls for, and it would leave two lists of the same tags.
- **Entry points.** The command palette's thread actions get the item through `useThreadActionMenu`. Selecting it closes the palette and opens the picker.
- **Permissions.** The item requires `orchestration:operate` through the existing `threadActionRequiresOperate` default. It is not a triage action, so triage-only grants see it disabled.
- **Icons.** The new icon name needs a path entry in `contextMenuFallback.ts` and the palette's `ICONS` map.

**The web picker** is a standard `ui/dialog` titled **Tag thread**, with the thread name as its description. It holds a `ui/input` and a list of plain buttons. Each tag is a toggle button (`aria-pressed`), so keyboard and screen-reader users reach every control with Tab.

- Arrow keys move the highlight. Enter toggles the highlighted tag, or creates the highlighted new tag. Escape closes.
- Each listed row has a "Remove from list" button that is visible on hover and focus and reachable with Tab.
- The create and re-add rows show the 21-colour grid. Choosing a swatch changes the pending colour.
- Writes go through `setThreadTag` (a new client-runtime environment command dispatching `thread.tag.set`) and `serverEnvironment.updateSettings` for list changes.
- Without `settings:write` (checked with `serverEnvironment.updateSettings.permissionAtom`), the create, re-add and remove controls are replaced by a one-line explanation.

**The mobile picker** is a `ThreadTagSheet` (plus an Android variant if the snooze sheet needs one) with the same field, list and grid. It is opened from a **Tag as…** long-press item with the `tag` SF Symbol, and uses the same client-runtime helpers and commands.

### 6. Chips read one memoised map per environment

A client-runtime atom family, `threadTagColorsAtom(environmentId)`, turns that environment's `threadTagList` into a `Map<tag, colorId>`. It recomputes only when the setting changes.

- **Web.** `SidebarThreadRow` reads the map for its thread's environment and renders chips from `thread.tags`:
  - **One-line rows:** the first chip after the title (before the pin and status badges), then a "+N" chip.
  - **Rows with a details line** (cards and two-line folder rows): up to two chips at the start of that line, then "+N".
  - Chips are `flex-none` with a capped width and truncate, so the title keeps priority. An untagged row renders nothing extra.
- **Mobile.** `thread-list-v2-items.tsx` rows render the same chips under the title. That also covers the iPad navigation sidebar, which reuses these rows.
- **Accessibility.** The row's accessible label gains the tag names.
- **Locale.** Tag names are user text and are not translated. The "+N" and the label wording are translated.

### 7. No server work beyond the setting

- `thread.tag.set` already validates the tag and requires `orchestration:operate`.
- `AgentAwarenessRelay` already forwards `thread.tags-updated`.
- Settings already reach remote, relay and tunnel clients through the server config stream.
- The server change is limited to the settings schema (default `[]`) and a settings test.

## Risks / Trade-offs

- **[Two devices edit the tag list at the same moment]** → Whole-array replacement means the later write wins. The client always builds from the latest live settings, so this needs two writes within one round-trip. A lost entry only loses its colour; the tag stays on its threads and gets a derived colour.
- **[A newer client talks to an older remote server that doesn't know `threadTagList`]** → The patch key is ignored, so the colour is not recorded. Tags still apply, because `thread.tag.set` predates this, and show their derived colour. This is acceptable for an environment that hasn't updated yet.
- **[Light shades are hard to read]** → Chip text and tint are explicit per-theme pairs, guarded by the contrast test. Swatches in the picker get a 1px inset ring.
- **[Chips eat title width in narrow sidebars]** → One-line rows show at most one named chip plus "+N", capped in width. The user accepted this trade-off when picking style C over the edge bar.
- **[Settings payload growth]** → At most 100 entries of a short name and a colour id: a few KB in the worst case. It is sent only when settings change.

## Migration Plan

- No data migration. `threadTagList` defaults to empty, and existing tags on threads show with derived colours until someone picks them in the picker.
- To roll back, revert the client changes. Tags stay on threads, and the unused setting is ignored.
