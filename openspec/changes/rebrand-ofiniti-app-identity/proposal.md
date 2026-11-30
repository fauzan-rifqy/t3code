# Proposal

## Why

After change 1 the app looks and reads like Ofiniti Code. But installers, the operating system and the network still see T3 Code:

- Builds install as "T3 Code (Beta)" with bundle id `com.t3tools.t3code` and the `t3code://` URL scheme.
- The server sends usage telemetry to T3's PostHog by default.
- A build made in CI takes its update feed from whatever repository builds it. In the private Ofiniti repo that feed can't be read without a token on every laptop.
- About 15 GitHub workflows publish to T3's accounts and will fail or misfire in an Ofiniti repository.

This change gives the installed app its own identity and stops it from talking to T3's services.

## What Changes

- **BREAKING (install identity):** desktop builds install as **Ofiniti Code** (nightly: "Ofiniti Code (Nightly)"; dev runtime: "Ofiniti Code (Dev)") with app id `com.ofiniti.code` (dev `com.ofiniti.code.dev`), executable `ofiniti-code`, installer and package names `Ofiniti-Code-<version>-<arch>`, a matching Linux desktop entry, WM class and metainfo, and maintainer Ofiniti. Windows uses the new AppUserModelID.
- **BREAKING (URL scheme):** the desktop app registers and handles `ofiniti-code://` (dev `ofiniti-code-dev://`) instead of `t3code://`.
- **Telemetry off unless Ofiniti configures it:** the built-in T3 PostHog key and the `ingest.t3.codes` host are removed. Telemetry sends nothing unless a build or environment supplies its own key and host. The existing opt-outs keep working.
- **No implicit update feed:** a build gets an update feed only when one is set explicitly. The repository the build runs in no longer becomes the feed. Without a feed, the app says that updates are installed manually and never contacts GitHub for them.
- **CI:** workflows that publish to T3's accounts (desktop releases and previews, relay deploy and previews, AUR, Expo/EAS and APK builds) are removed. The checks workflow stays.
- Out of scope: data folders, `T3CODE_*` variable names and internal identifiers (change 3); `app.t3.codes` links (change 4); mobile identity (change 5); code signing and notarization, which wait for Ofiniti's Apple and Windows certificates.

## Capabilities

### New Capabilities

- `desktop-app-identity`: how the installed desktop app identifies itself to the operating system and the user: name, ids, executable, installers and URL scheme.
- `usage-telemetry`: what usage data the app sends, to whom, and by default.
- `release-distribution`: where builds come from and how the installed app updates.

### Modified Capabilities

None. No specs exist yet under `openspec/specs/`.

## Impact

- **Build** (`scripts/build-desktop-artifact.ts`): app id, product names, artifact names, Linux config and resources, publish config resolution.
- **Desktop** (`apps/desktop`): `productName` in `package.json`, AppUserModelID and Linux desktop entry names in `DesktopEnvironment.ts` and `DesktopEarlyElectronStartup.ts`, protocol registration and handling, the dev Electron runtime bundle name, update status copy, and `resources/linux/*.metainfo.xml`.
- **Server** (`apps/server/src/telemetry/AnalyticsService.ts`): defaults for the telemetry key and host.
- **CI** (`.github/workflows`): T3-account workflows removed.
- **Docs**: `docs/user/updating.md`, `docs/user/telemetry.md`, `docs/operations/03_release.md`, `00_development.md`.
- Existing installs: macOS treats the new bundle id as a new app, so Screen Recording and Accessibility permissions are asked again. Data folders are unchanged in this change.
