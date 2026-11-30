# Design

## Context

See proposal.md for why. This is change 2 of the rebrand and depends on change 1 (`rebrand-ofiniti-visual-identity`), which renames the brand constants and the visible copy. Decisions already made with the developer: Ofiniti Code is a separate product in a private Ofiniti GitHub repository. Installs are manual at first. Remote access stays on LAN, Tailscale and SSH, with no Connect keys configured. Telemetry must not reach T3.

Where identity and network behaviour live today:

- **Build** (`scripts/build-desktop-artifact.ts`):
  - `DESKTOP_APP_ID = "com.t3tools.t3code"`
  - `resolveDesktopProductName` gives "T3 Code (Nightly)" or `productName` from `apps/desktop/package.json` ("T3 Code (Beta)")
  - `artifactName "T3-Code-…"`
  - Linux: `executableName "t3code"`, maintainer `T3 Tools <hello@t3.codes>`, `StartupWMClass "com.t3tools.T3Code"`, protocols `t3code` and `t3code-dev`, and `resources/linux/com.t3tools.t3code.metainfo.xml`
  - `resolveGitHubPublishConfig` takes the feed from `T3CODE_DESKTOP_UPDATE_REPOSITORY`, else from `GITHUB_REPOSITORY`
- **Desktop runtime**:
  - `DesktopEnvironment.ts` holds the AppUserModelID (`com.t3tools.t3code(.dev)`)
  - `DesktopEarlyElectronStartup.ts` holds the Linux desktop entry names (`com.t3tools.T3Code(.Development).desktop`)
  - `ElectronProtocol.ts` registers the schemes
  - `ensure-electron-runtime` builds the dev bundle "T3 Code (Dev).app"
  - `DesktopUpdatePolicy` already supports a runtime `feedUrl` (custom feed)
- **Server telemetry** (`AnalyticsService.ts`): `T3CODE_POSTHOG_KEY` defaults to T3's project key and `T3CODE_POSTHOG_HOST` to `https://ingest.t3.codes`. It is on by default outside CI.
- **CI**: `ci.yml` runs checks. About 15 other workflows publish to T3's accounts: `release.yml`, `release-desktop.yml`, `desktop-macos-preview*.yml`, `deploy-relay.yml`, `relay-preview*.yml`, `publish-aur.yml`, and the `mobile-eas-*`, `mobile-dev-client` and `mobile-android-apk` workflows.

## Goals / Non-Goals

**Goals:**

- Nothing in an installed build names T3 to the operating system, and nothing it sends reaches T3.
- Keep each identity value in one place in the build script and one place in the runtime, so later moves (signing, an update host) change one line.

**Non-Goals:**

- Data folders (`t3code-v2`, `t3code-dev`, `~/.t3`, the `$XDG_DATA_HOME/t3code` helper folders), `T3CODE_*` environment variable names, internal ids such as `com.t3tools.SnapShot`, and the KDE and GNOME capture helper names. All of these are change 3, which adds a migration. Keeping them here means a reinstall finds its data.
- Code signing and notarization. Builds stay unsigned until Ofiniti has an Apple Developer ID and a Windows certificate.
- A hosted update feed. The runtime custom-feed support is kept, so a generic feed can be added later without another identity change.

## Decisions

### One identity block in the build script

Replace the scattered literals with one `OFINITI_DESKTOP_IDENTITY` object in `build-desktop-artifact.ts`:

- `appId`: `com.ofiniti.code`
- `productName`: "Ofiniti Code"
- `nightlyProductName`: "Ofiniti Code (Nightly)"
- `artifactPrefix`: `Ofiniti-Code`
- `executableName`: `ofiniti-code`
- `linuxDesktopId`: `com.ofiniti.Code`
- `schemes`: `ofiniti-code`, `ofiniti-code-dev`
- `maintainer`: Ofiniti

`resolveDesktopProductName`, the Linux block and the deb `fpm` paths read from it. `apps/desktop/package.json` `productName` becomes "Ofiniti Code". The Beta label stays only in the window title, through `APP_STAGE_LABEL`.

### Runtime ids follow the same values

`DesktopEnvironment.ts` (AppUserModelID `com.ofiniti.code` and `.dev`), `DesktopEarlyElectronStartup.ts` (desktop entry `com.ofiniti.Code.desktop` and `com.ofiniti.Code.Development.desktop`) and `ElectronProtocol.ts` (schemes) take the new values. These must equal the build script's values, or Linux launchers stop grouping windows and Windows notifications lose their app, so a test asserts the two agree. Rename the metainfo resource to `com.ofiniti.code.metainfo.xml` with Ofiniti's name, summary and URLs. `ensure-electron-runtime` names the dev bundle "Ofiniti Code (Dev).app".

Open question found while applying: the desktop serves its own UI from `t3code://app`. Chromium keys that page's local storage and IndexedDB (drafts, client settings, theme, browser history) by origin, and the Codex ChatGPT sign-in returns through the browser to the page's own `t3code://app/settings/...` URL. Renaming the scheme therefore either resets that client data (page origin moves) or breaks the sign-in return (only the OS registration moves) unless the return path is rewired. The scheme stays `t3code` until the developer chooses; the other runtime ids move now.

_Alternative:_ derive the runtime values from a shared module imported by both. Rejected: the build script is a standalone Node script and the runtime is bundled by tsdown. A cross-check test is smaller than a shared package for eight strings.

### Telemetry has no default destination

Remove the defaults for `T3CODE_POSTHOG_KEY` and `T3CODE_POSTHOG_HOST` in `AnalyticsService.ts`. `telemetryEnabled` additionally requires both to be set, non-empty, and the host to be an `https:` URL, or plain `http:` on a loopback address (a local collector, and the tests' server), which never leaves the machine. Opt-outs are unchanged. With nothing configured, `record` returns false and no request is made. The variable names stay `T3CODE_*` until change 3 renames every variable at once.

### Update feed only on purpose

`resolveGitHubPublishConfig` drops its `GITHUB_REPOSITORY` fallback and reads only `T3CODE_DESKTOP_UPDATE_REPOSITORY`. With no feed, electron-builder gets no `publish` block, so no `app-update.yml` is written. `DesktopUpdatePolicy` treats a missing feed as a "manual installs" state instead of an error. The update UI (settings and the update button) shows "This build is updated by installing a new version" and hides check and download. `docs/user/updating.md` describes manual installs.

_Alternative:_ set `T3CODE_DISABLE_AUTO_UPDATE` in builds. Rejected: that reads as "updates turned off by a setting", while the real state is "no feed exists", and a later feed should only need the repository variable.

### Remove T3-account workflows

Delete the workflows listed in Context. Keep `ci.yml` and the repository hygiene workflows (`pr-size`, `pr-limits`, `issue-labels`) after checking they reference no T3 secrets or `pingdotgg`. `docs/operations/03_release.md` gets a short "Releasing Ofiniti Code" section: build locally with `vp run dist:desktop:*`, which produces unsigned artifacts named `Ofiniti-Code-*`, and upload them to the internal share. Its T3 release steps are removed.

## Risks / Trade-offs

- [macOS sees a new bundle id: Screen Recording and Accessibility permissions are asked for again, and the old "T3 Code (Beta).app" stays installed beside the new app] → Note it in the hand-off. The user deletes the old app. Data is untouched because folders don't change until change 3.
- [Old `t3code://` links stop opening the app] → No hosted service makes those links for this fork (Connect is off, and `app.t3.codes` links are change 4).
- [Unsigned builds trigger Gatekeeper and SmartScreen warnings] → Accepted for internal manual installs until signing certificates exist. The release doc gives the right-click Open step.
- [Deleting the workflows loses the upstream release pipeline] → It belonged to T3's accounts and could not run in the Ofiniti repository. Its history stays in git.
- [A telemetry key or host left in a developer's shell would turn sending back on] → Only when both are set to an `https:` host. That is an explicit choice, and the opt-outs still apply.

## Migration Plan

Install the new build next to the old one, check it, then delete "T3 Code (Beta).app" (or the old Linux package). Data folders and settings carry over unchanged, because folders move only in change 3. Rollback: reinstall the previous build.
