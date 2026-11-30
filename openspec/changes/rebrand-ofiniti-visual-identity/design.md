# Design

## Context

See proposal.md for why. This is change 1 of five in the rebrand. Changes 2 to 5 are app identity and safety, internal identifiers, hosted links, and mobile store identity. Decisions already made with the developer:

- Ofiniti Code is a separate product. Upstream T3 Code is a source to cherry-pick from, not a parent to merge, so there is no reason to keep copy diffs small for upstream merges.
- The design reference is the organisation's Ofiniti Design System (FuelBoss tokens): Purple 500 `#7772F1` brand and accent, Lilac dark chrome, Inter body, Poppins headings. A before and after mockup was reviewed on a design canvas and the Ofiniti default theme was chosen.
- Ofiniti Connect stays unconfigured (LAN, Tailscale and SSH only), but its copy is renamed now.

Where things live today:

- **Name.** `apps/web/src/branding.ts` (`APP_BASE_NAME = "T3 Code"`, overridable by desktop) and `apps/desktop/src/app/DesktopEnvironment.ts` (`APP_BASE_NAME`). About 2,100 source lines say "T3 Code" across server, web, desktop, mobile and providers. Translation catalogues hold about 216 product-name strings and about 159 "T3 Connect" strings, and the user docs about 430 lines.
- **Mark.** `apps/web/src/components/T3Wordmark.tsx`, used by `SidebarChrome`, `standalone-page`, `V2LifecycleRow` and `TimelineToolActivityIcon`.
- **Look.** The standard palette is `T3_CODE_LIGHT_THEME_COLORS` and `T3_CODE_DARK_THEME_COLORS` in `packages/shared/src/themePalettes.ts`, shared with mobile. `apps/web/src/index.css` paints the same values as base tokens for "System", "Light" and "Dark". `themePalette.ts` mirrors them in `getStandardThemeColors`, `STANDARD_WEB_PAINTED_COLORS` (dark canvas `#000`) and `getDefaultThemeColors` (which returns the T3 Chat theme). `BUILT_IN_THEMES` starts with `T3_CHAT_THEME`, and mobile falls back to it.
- **Fonts.** `@fontsource-variable/inter` is already bundled (`main.tsx`), but `DEFAULT_SANS_FONT_STACK` puts the system font first. Poppins is not bundled.
- **Icons.** `assets/{prod,dev,nightly}/app-icon.icon` are Icon Composer projects. The mark layer is `text.svg`, and dev and nightly add annotation and cloud layers. `vp run icons:export` regenerates every format except the macOS PNGs, which are exported by hand. Mobile Android icons are in `apps/mobile/assets`.

## Goals / Non-Goals

**Goals:**

- No user-visible or agent-visible "T3 Code", "T3 Connect" or "T3 Chat" as this product's name, on any client or in any locale.
- One mark component and one standard palette source for every client.
- Keep existing translations: renaming must not reset nine locales to English.

**Non-Goals:**

- Installer and OS identity, telemetry, update feed (change 2).
- Package scope, `T3CODE_*` variables, `~/.t3`, the `t3` CLI, `t3.json`, internal identifiers and comments, asset file names, and `AGENTS.md` (change 3, or the developer's own decision for `AGENTS.md`).
- `app.t3.codes` and `t3.codes` links, and the `apps/marketing` site (change 4).
- Mobile bundle IDs, store listing, and mobile fonts (change 5).

## Decisions

### Rename copy literally, keep one constant for programmatic names

Copy says "Ofiniti Code" literally, the way it said "T3 Code". Translators and readers see the real name, and nothing upstream needs to merge cleanly. Code that composes names (window titles, desktop branding, `APP_DISPLAY_NAME`) keeps reading `APP_BASE_NAME`, which becomes "Ofiniti Code" in both web and desktop.

_Alternative:_ a `{product}` variable in every string. Rejected: it rewrites about 375 translated sentences for a name that will not change again, and the i18n guide already treats product names as plain English inside sentences.

### Carry translations across the key change

gt keys are hashes of the English text, so changing the English drops each old key and adds a new key with an English value. A one-off script, kept out of the repo, does the following:

1. Record each old key's translated values.
2. Apply the source rename and run `vp run i18n:generate` in web, mobile and desktop.
3. For each new key, find the old key whose English, after the same replacements, equals the new English, and copy its translated values across with the same replacements applied ("T3 Code" to "Ofiniti Code", "T3 Connect" to "Ofiniti Connect").

Product names stay English in every locale, so a plain replacement is correct. Keys with no match keep English, and the script prints them for review. `vp run i18n:check` must pass afterwards.

### A guard against the old name coming back

Add a unit test that reads every shipped translation catalogue (web, mobile, desktop) and fails on "T3 Code", "T3 Connect" or "T3 Chat", except the allowlisted attribution strings. Cherry-picks from upstream will keep bringing the old name in, and this catches it in `check:changed` rather than in the UI.

### One mark component: `OfinitiMark`

Replace `T3Wordmark` with `OfinitiMark`. It renders the trident path (`viewBox 0 0 170 151`), takes `className`, and fills with `currentColor`, so callers choose the colour: the sidebar and standalone pages pass the brand colour, while timeline and tool icons keep their muted icon colour so they sit with other icons. The sidebar lockup becomes the trident plus "Ofiniti Code", replacing the T3 glyph plus "Code". The brand colour comes from a `--brand-mark` CSS variable set to Purple 500, so a theme can override it.

### Re-skin the standard palette instead of adding a theme

The Ofiniti look replaces the standard palette rather than being added as an "Ofiniti" theme. "System", "Light" and "Dark" all paint the standard palette, and an extra theme would leave those three showing T3's look. Concretely:

- In `packages/shared/src/themePalettes.ts`, rename `T3_CODE_*_THEME_COLORS` to `STANDARD_*_THEME_COLORS` and fill every colour role from the Ofiniti tokens. The mapping is the one reviewed on the design canvas: canvas, sidebar, surfaces, borders, text, muted text, accent and focus Purple 500, accent surfaces from Purple 100 and 200 in light and Lilac 600 and 700 in dark, message surfaces, status families from Red, Orange and Green, and code and search colours re-derived.
- `apps/web/src/index.css`: set the `:root` and dark base tokens to the same values. The dark canvas becomes `#171E22` instead of `#000`.
- `themePalette.ts`: `STANDARD_WEB_PAINTED_COLORS` and `getDefaultThemeColors` now return the standard palette, no longer T3 Chat.
- Muted text in each mode is checked against the existing `STANDARD_*_MUTED_CONTRAST` targets. The values that sit near 3.8:1 are graphics only (the send button and the white trident).

### Remove T3 Chat, keep its ids reserved

Remove `T3_CHAT_THEME` from `BUILT_IN_THEMES` and `BUILT_IN_THEME_IDS`. Keep `t3-chat` and `t3-chat-dark` in `RESERVED_THEME_IDS`, and map both through the existing legacy path (`legacyThemeMode`) to the standard palette in the matching appearance. Mobile's fallback in `mobileTheme.ts` becomes the standard palette. Grove, Ocean, Ember and Iris stay.

### Fonts on web and desktop

`DEFAULT_SANS_FONT_STACK` becomes `"Inter Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`, so the bundled Inter wins. Add `@fontsource/poppins`, weights 400 and 500 only, imported in `main.tsx` next to Inter, plus a `--font-heading` token used by the draft hero heading and other page titles. Code font and user font preferences are unchanged. No runtime Google Fonts request, because the desktop app must work offline.

### Icons from one trident source

In each Icon Composer project, replace `text.svg` with the trident and set the background in `icon.json`:

- prod: solid Purple 500, white mark
- dev: solid Lilac 800, Purple 300 mark
- nightly: an automatic gradient from Purple 700 to 900, white mark

Remove the `annotations.svg`, cloud and `background.svg` layers. Run `vp run icons:export` (Icon Composer 2 or newer on macOS) to regenerate Windows, Linux, iOS and web icons and `apps/web/public`. Export the three macOS PNGs by hand with the `macOS pre-Tahoe` settings in `assets/README.md`, then run `vp run icons:export:android` for the mobile Android set. Asset file names (`blueprint-*`, `black-*`, `t3-black-*`) stay as they are for now. They are internal and are renamed in change 3.

### Agent-facing text goes through the evals

Server instructions, MCP tool descriptions and any agent prompt that says "T3 Code" are renamed. Per `AGENTS.md`, read `evals/README.md` and run the evals it names for changed model-facing text before landing. This includes the PR task prompts added in `add-new-thread-project-overview` ("T3 Code's pull request tools").

### Attribution and repository docs

- About page (`settings/about`) and the open-source licenses page get the statement: "Ofiniti Code is based on the T3 Code source code. It is not affiliated with or endorsed by T3 Tools, Inc." The original MIT notice stays in `LICENSE` and the licenses page.
- `README.md` is rewritten for Ofiniti Code.
- `TRADEMARK.md` is replaced by a short notice: Ofiniti names and marks belong to Ofiniti, the project derives from T3 Code under MIT, and T3 marks belong to T3 Tools.

## Risks / Trade-offs

- [The copy diff is large, about 2,500 lines plus catalogues, and touches many files at once] → It is one mechanical rename plus reviewed hand edits for sentences that read oddly afterwards (for example "Ofiniti Code's" possessives and line wrapping in narrow UI). The old-name guard test and `check:changed` catch misses.
- [Translation remap misses some keys, which then fall back to English] → The script prints unmatched keys. Each is translated by hand or accepted as English before landing.
- [Icon export needs Icon Composer on macOS, plus manual macOS exports] → The developer's machine is macOS. The task lists the exact export settings, and `vp run icons:check` verifies the outputs match the sources.
- [The dark canvas moves from black to navy, which some users may dislike] → The other built-in themes and custom themes stay available in Appearance settings.
- [Upstream cherry-picks reintroduce "T3 Code"] → The guard test fails until they are renamed.
- [Eval runs cost model usage] → They are limited to the changed agent-facing text, as `evals/README.md` describes.
- [The desktop app passes `APP_BASE_NAME` to `app.setName`, and on macOS and Linux Electron keys its safe-storage encryption (Keychain or libsecret "<name> Safe Storage") to that name. After the rename, data encrypted under the old name can't be read: saved remote-environment credentials and the browser panel's cookies. Windows keeps its key in the unchanged `t3code-v2` user-data folder and is not affected.] → Accepted as a one-time reset: today's users are this fork's developers. They re-pair saved environments and sign in again in the browser panel. Decrypt failures are already typed errors, and the connection catalogue keeps a catalogue it can't read, so nothing crashes. _Alternative:_ keep the old name for `app.setName` and use the new one only for display. Rejected: Electron's role-based app menu reads `app.name`, so macOS would keep showing "Quit T3 Code" and "Hide T3 Code".

## Migration Plan

No data migration. Saved theme preferences for "T3 Chat" resolve to the standard look. Rollback is a revert of this change. Installer identity and data folders are untouched until changes 2 and 3.
