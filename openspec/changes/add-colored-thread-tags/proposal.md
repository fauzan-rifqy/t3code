# Proposal

## Why

People mark threads that need something specific from them (a release blocker, a review, a reply from a client), but the sidebar only offers pin, settle and snooze, none of which say _why_ a thread matters. Threads already carry a list of tags on the server (added for hiding tagged threads while recording), yet no client can set them or show them. Coloured, user-named tags let people spot those threads at a glance on every device.

## What Changes

- Add **Tag as…** to the thread menu. It appears in the sidebar's right-click menu, the chat header's thread menu and the command palette's thread actions on web and desktop, and in the long-press menu on mobile.
- **Tag as…** opens a tag picker with a text field and a list of known tags. A thread can carry several tags. Picking a listed tag adds it to the thread, or removes it if the thread already has it. Typing a name that isn't listed offers to create it.
- A new tag gets a random colour from a fixed palette of 21 colours: 7 hues × 3 shades. The picker prefers colours no other tag uses yet, and the user can pick another colour before creating the tag.
- Tags are kept in a per-environment tag list. Creating a tag adds it to the list. Tags found on threads but missing from the list (for example, set by an older client) also show in the picker.
- A tag can be **removed from the list** in the picker. This only hides it from the list; threads that carry it keep it and keep its colour. Typing the name again brings it back to the list with its previous colour, unless the user picks a new colour, which recolours the tag everywhere.
- The thread rows show each tag as a tinted **name chip** (style C from the design review). One-line rows show the first chip after the title, then "+N" for any others. Two-line rows show up to two chips on the second line. Mobile rows show chips under the title.
- No **BREAKING** changes. `thread.tag.set` and `Thread.tags` already exist and are unchanged. The tag list is a new, optional server setting, so older clients ignore it.

## Capabilities

### New Capabilities

- `thread-tags`: user-named, coloured tags on threads. Covers applying and removing tags, the per-environment tag list and its colours, and how tagged threads appear in thread lists on web, desktop and mobile.

### Modified Capabilities

<!-- None: openspec/specs/ has no capabilities yet. -->

## Impact

- **Contracts** (`packages/contracts`):
  - a `ThreadTagColor` literal set (21 ids) and a `threadTagList` server setting (tag, colour, listed) with lenient decoding;
  - the matching settings patch key.
  - The `thread.tag.set` command, the `thread.tags-updated` event and `Thread.tags` are reused unchanged.
- **Server:** no new commands or events. Settings persistence picks up the new key through the existing schema. `thread.tag.set` already enforces `orchestration:operate`.
- **Client runtime** (`packages/client-runtime`):
  - a `setThreadTag` environment command;
  - pure helpers to resolve a tag's colour, build the picker's list, and pick a random unused colour.
  - These are shared by web and mobile.
- **Web/desktop** (`apps/web`):
  - thread menu builder (`threadActionMenu.logic.ts`) and its three entry points;
  - a new tag picker dialog host;
  - name chips in `SidebarThreadRow`;
  - palette icon mapping for the new menu item.
  - Desktop reuses the web UI; the native context menu needs no IPC change.
- **Mobile** (`apps/mobile`):
  - long-press menu item;
  - a tag picker sheet;
  - chips in thread list rows (`thread-list-v2-items.tsx`), which also covers the iPad navigation sidebar.
- **i18n:** new strings in all web and mobile locales.
- **Docs:** a "Tag threads" section in `docs/user/thread-sidebar.md`.
- **Performance:** no new websocket traffic beyond the existing `thread.tags-updated` event and one small settings value (at most 100 entries). Chips are static; nothing animates.
- **Out of scope:**
  - an MCP tool for agents to tag threads;
  - filtering or grouping the sidebar by tag;
  - bulk-tagging several selected threads;
  - a settings page for the tag list;
  - a UI for the existing "hide tagged threads while recording" setting.
