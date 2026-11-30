# Proposal

## Why

This fork becomes Ofiniti Code, a separate Ofiniti product. `TRADEMARK.md` requires a distributed fork to replace the T3 Code name, the T3 wordmark, logos, app icons and the T3 Connect name, and to keep any mention of its origin factual and clearly unofficial. Today the app shows T3 branding on every surface, in a grey-and-blue look that does not match Ofiniti's design system. This change makes everything a user sees say and look like Ofiniti Code. It comes first in the rebrand because it is the part users notice, and later changes build on its names.

## What Changes

- **BREAKING (branding):** every user-visible "T3 Code" becomes "Ofiniti Code" and every "T3 Connect" becomes "Ofiniti Connect". This covers the web, desktop and mobile UI, window titles, notifications, translations in every locale, server messages a user can read, agent-facing instructions and tool descriptions, and the user docs.
- The Ofiniti trident replaces the T3 glyph everywhere the app draws its mark: the sidebar header (trident plus "Ofiniti Code"), standalone pages, timeline rows for the app's own events, and tool activity for the app's own tools. The mark uses Ofiniti's brand-mark colour, Purple 500 `#7772F1`.
- New app icons and favicons from the trident, one per release channel: prod on Purple 500 with a white trident, dev on Lilac 800 `#232938` with a Purple 300 trident, nightly on a Purple 700 to 900 gradient with a white trident. T3's blueprint annotations and nightly clouds are removed.
- **BREAKING (look):** the standard light and dark palette, which applies to "System", "Light" and "Dark", becomes Ofiniti's. It uses Purple 500 as the accent and focus colour, Ofiniti greyscale surfaces in light mode, a `#171E22` canvas with Lilac panels in dark mode, and Ofiniti's status colours. The interface font becomes Inter and headings use Poppins, both bundled with the app.
- The "T3 Chat" built-in theme is removed. A saved preference for it falls back to the standard Ofiniti look. The other built-in themes stay.
- About and the open-source licenses page state, in plain text, that Ofiniti Code is based on the T3 Code source code and is not affiliated with or endorsed by T3 Tools, Inc. The MIT notice is kept.
- Out of scope, handled by later changes: installer and OS identity, telemetry and updates (change 2); package names, environment variables, data folders, the CLI command and the project file (change 3); hosted links and domains (change 4); mobile store identity (change 5).

## Capabilities

### New Capabilities

- `product-branding`: the product's name, mark, app icons and attribution wherever a user, a translator or an agent meets them.
- `default-theme`: the standard look the app opens with, in light and dark, including its fonts.

### Modified Capabilities

None. No specs exist yet under `openspec/specs/`.

## Impact

- **Web and desktop renderer** (`apps/web`): `branding.ts`, the wordmark component and its four call sites, `index.css` base tokens, `themePalette.ts` standard colours, appearance font defaults, favicons and manifest in `public/`, and translations.
- **Shared** (`packages/shared/src/themePalettes.ts`): the standard light and dark palette, built-in theme ids, and reserved and legacy theme ids.
- **Desktop** (`apps/desktop`): the branding constant and its translations. Installer metadata is change 2.
- **Mobile** (`apps/mobile`): copy, translations, the default theme palette and icon assets. Store identity is change 5.
- **Server** (`apps/server`): user-readable messages and agent-facing text. The latter needs the model-behaviour evals in `evals/`.
- **Assets** (`assets/{prod,dev,nightly}`): Icon Composer projects and the exported icons.
- **Docs**: `docs/user`, `README.md` and `TRADEMARK.md` reworded for Ofiniti Code.
- No wire or contract changes.
