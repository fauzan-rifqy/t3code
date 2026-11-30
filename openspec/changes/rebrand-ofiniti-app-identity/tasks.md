# Tasks

## 1. Install identity

- [x] 1.1 Add the `OFINITI_DESKTOP_IDENTITY` block to `scripts/build-desktop-artifact.ts`. Use it for `appId`, product names, `artifactName`, the AppImage names, the Linux `executableName`, `maintainer`, protocols, `StartupWMClass` and the deb `fpm` paths. Set `productName` in `apps/desktop/package.json` to "Ofiniti Code". Verify with build-config tests for mac, Windows and Linux that every identity field is Ofiniti's and that no value contains "t3", "T3" or "t3.codes".
- [x] 1.2 Rename the Linux metainfo resource to `com.ofiniti.code.metainfo.xml` with Ofiniti's name, summary and URLs. Verify that `appstreamcli validate` (or the existing metainfo test) passes on it.
- [ ] 1.3 Update the runtime ids: the AppUserModelID in `DesktopEnvironment.ts`, the desktop entry names in `DesktopEarlyElectronStartup.ts`, the schemes in `ElectronProtocol.ts` and any self-built app links, and the dev bundle name in `ensure-electron-runtime`. Add a test that the runtime values match the build script's identity block. Verify with that test and with the existing protocol and startup tests updated to the new values.

## 2. Telemetry

- [x] 2.1 Remove the default key and host in `AnalyticsService.ts`, and require both, with an `https:` host, before sending. Verify with `AnalyticsService` tests: no key and host means nothing is sent and no fetch is made; host only means nothing is sent; both set means events go to that host; both set with `DO_NOT_TRACK` or the setting off means nothing is sent.
- [x] 2.2 Rewrite `docs/user/telemetry.md` for the new default. Verify that the page reads correctly and does not mention T3 or `t3.codes`.

## 3. Updates

- [x] 3.1 Remove the `GITHUB_REPOSITORY` fallback from `resolveGitHubPublishConfig`, so the feed comes only from `T3CODE_DESKTOP_UPDATE_REPOSITORY` and no `publish` block is written otherwise. Verify with build-script tests for: no variables, only `GITHUB_REPOSITORY` (no feed), and the explicit variable (feed).
- [x] 3.2 Make `DesktopUpdatePolicy` and the update UI treat a missing feed as the manual-install state: an explanatory line, and no check or download actions. Update `docs/user/updating.md`. Verify with update-machine and settings tests that no update request is made and no check action shows without a feed, and that a configured feed still behaves as before.

## 4. CI and release docs

- [x] 4.1 Delete the workflows that publish to T3's accounts (release, desktop release and previews, relay deploy and previews, AUR, Expo/EAS and APK builds). Check the remaining workflows for `pingdotgg`, T3 secrets and `t3.codes`. Verify that a grep of `.github/workflows` finds none, and that `ci.yml` still parses.
- [ ] 4.2 Replace the T3 release steps in `docs/operations/03_release.md` with "Releasing Ofiniti Code": unsigned local builds, artifact names, the internal share, and the Gatekeeper and SmartScreen first-open steps. Update `00_development.md` where it names T3's release outputs. Verify that the documented commands produce `Ofiniti-Code-*` artifacts.

## 5. Integration

- [x] 5.1 Run `vp run check:changed` and the touched tests with `vp test run`. Verify that both pass, apart from the known local failures recorded for this machine.
- [ ] 5.2 Build a local macOS DMG with `vp run dist:desktop:dmg:arm64`, rebuild and restart the dev app, and commit to `develop`. Verify that the DMG is named `Ofiniti-Code-…`, installs as "Ofiniti Code.app" next to the old app, opens with existing data, and makes no request to `ingest.t3.codes` or GitHub releases. Then hand the developer the feature list and the old-app cleanup note.

## Workflow follow-up

- Push `develop` only after the developer approves.
- Changes 3 (internal identifiers and data migration), 4 (hosted links) and 5 (mobile) need their own proposals. Code signing waits for Ofiniti's certificates.
