# Tasks

## 1. Standard Ofiniti palette

- [x] 1.1 In `packages/shared/src/themePalettes.ts`, rename `T3_CODE_*_THEME_COLORS` to `STANDARD_*_THEME_COLORS` and fill every colour role from the Ofiniti light and dark tokens per design.md. Remove `T3_CHAT_THEME` from `BUILT_IN_THEMES` and `BUILT_IN_THEME_IDS`, and keep `t3-chat` and `t3-chat-dark` reserved. Verify with a shared test that every role in both palettes parses, that text and muted text meet 4.5:1 on canvas, surface and card, and that "t3-chat" is reserved but not built in.
- [x] 1.2 Repaint `apps/web/src/index.css` base tokens (`:root` and dark) with the same values (dark canvas `#171E22`). Point `STANDARD_WEB_PAINTED_COLORS`, `getStandardThemeColors` and `getDefaultThemeColors` in `themePalette.ts` at the standard palette, and map stored `t3-chat` and `t3-chat-dark` preferences to the standard palette in the matching appearance. Verify with `themePalette` and `themeBoot` tests for the standard colours and the legacy T3 Chat mapping.
- [x] 1.3 Make mobile's default theme and its fallback in `apps/mobile/src/lib/mobileTheme.ts` use the standard palette. Verify with `mobileTheme.test.ts`.

## 2. Fonts

- [x] 2.1 Put the bundled "Inter Variable" first in `DEFAULT_SANS_FONT_STACK` (and the matching `index.css` stack). Add `@fontsource/poppins` (400 and 500) through the workspace catalogue, import it in `main.tsx`, and add a `--font-heading` token used by the draft hero heading and other page titles. Verify with an `appearanceFonts` test for the default stack and for a user font overriding it, and confirm the built web app makes no request to `fonts.googleapis.com`.

## 3. Brand mark

- [x] 3.1 Replace `T3Wordmark` with `OfinitiMark` (trident, `currentColor`, `className`) and update its four call sites. The sidebar lockup shows the trident in `--brand-mark` (Purple 500) plus "Ofiniti Code" with an accessible name, and timeline and tool icons keep their muted colour. Verify with a browser test of the sidebar header (mark plus name, accessible name) and the lifecycle row icon, and with `vp lint` (no remaining `T3Wordmark` import).

## 4. Name across copy, translations and agents

- [x] 4.1 Set `APP_BASE_NAME` to "Ofiniti Code" in `apps/web/src/branding.ts` and `apps/desktop/src/app/DesktopEnvironment.ts`. Rename "T3 Code", "T3 Connect" and "T3 Chat" (as this product's names) in user-visible source strings across web, desktop, mobile, client-runtime, shared, contracts, server and provider packages. Leave identifiers, environment variables, package names, file paths and comments for change 3. Verify that `vp run typecheck` passes for the touched packages, that a grep of user-visible strings finds only the attribution, and that the desktop dev app still starts over existing user data after the rename: saved environments it can no longer decrypt ask to be paired again rather than failing to start (see the safe-storage risk in design.md).
- [x] 4.2 Regenerate the web, mobile and desktop catalogues and carry translations across with the out-of-repo remap script from design.md. Review the unmatched keys it prints. Verify that `vp run i18n:check` passes and that no locale fell back to English for a renamed string that had a translation.
- [x] 4.3 Add the old-name guard test that fails on "T3 Code", "T3 Connect" or "T3 Chat" in any shipped translation catalogue outside the allowlisted attribution. Verify that it passes now and fails when a test fixture adds an old-name string.
- [ ] 4.4 Rename the product in agent-facing text: server instructions, MCP tool descriptions, and the PR task prompts in `pullRequestDetail.logic.ts`. Follow `evals/README.md` and run the evals it names for the changed text. Verify that the evals pass and that the existing prompt tests are updated to the new name.

## 5. Icons

- [ ] 5.1 In `assets/{prod,dev,nightly}/app-icon.icon`, replace `text.svg` with the trident, set the backgrounds and mark colours per design.md, and remove the annotation, cloud and background layers. Run `vp run icons:export`, export the three macOS PNGs by hand with the `assets/README.md` settings, and run `vp run icons:export:android`. Verify that `vp run icons:check` passes and that the favicon, manifest icons and splash in `apps/web/public` show the trident.

## 6. Attribution and docs

- [x] 6.1 Add the plain-text origin and non-affiliation statement to the About settings page and the open-source licenses page, and keep the original MIT notice. Verify with a browser test that both pages show the statement and no T3 mark.
- [x] 6.2 Rewrite `README.md` for Ofiniti Code, replace `TRADEMARK.md` with the short notice from design.md, and rename the product in `docs/user`. Verify that a grep of `docs/user` finds no "T3 Code" or "T3 Connect" outside the attribution, and that each page still reads correctly.

## 7. Integration

- [x] 7.1 Run `vp run check:changed` and the touched tests with `vp test run`. Verify that both pass, apart from the known local failures recorded for this machine.
- [x] 7.2 Rebuild and restart the desktop dev app, commit to `develop`, and hand the developer the list of what changed for UI testing in light and dark on web and desktop.

## Workflow follow-up

- Push `develop` only after the developer approves.
- Change 2 (`rebrand-ofiniti-app-identity`) follows. Changes 3 to 5 need their own proposals.
