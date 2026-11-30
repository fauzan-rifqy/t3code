# Releasing Ofiniti Code

Ofiniti Code has no release pipeline or update feed yet. Releases are unsigned desktop builds made on a developer's machine and shared internally. Installed apps do not update themselves: people install each new version by hand.

## Build the installers

Build on the platform you are releasing for. Builds write to `release/`:

```sh
vp run dist:desktop:dmg:arm64   # macOS, Apple silicon
vp run dist:desktop:dmg:x64     # macOS, Intel
vp run dist:desktop:win         # Windows
vp run dist:desktop:linux       # Linux AppImage and .deb
```

Artifacts are named `Ofiniti-Code-<version>-<arch>.<ext>`, for example `Ofiniti-Code-1.2.0-arm64.dmg`. The app installs as "Ofiniti Code".

A build gets an update feed only when `T3CODE_DESKTOP_UPDATE_REPOSITORY` is set to `owner/repo`. Leave it unset: the repository a build runs in never becomes its feed, and without a feed the app shows that updates are installed manually.

## Share a release

1. Smoke-test the installer on a clean account: install, open an existing project, and start a thread.
2. Upload the installers to the team's internal share, with the version and a short list of changes.

## First open of an unsigned build

- **macOS:** Gatekeeper blocks the first open. Right-click "Ofiniti Code" in Applications, choose **Open**, then **Open** again. On recent macOS versions, open **System Settings > Privacy & Security** and choose **Open Anyway**.
- **Windows:** SmartScreen shows "Windows protected your PC". Choose **More info**, then **Run anyway**.
- **Linux:** Mark the AppImage executable (`chmod +x`), or install the `.deb` with `sudo apt install ./Ofiniti-Code-<version>-amd64.deb`.

## Windows payload topology and update validation

Windows packages the bundled server and its unpacked native modules in `resources/server.asar` (+ `server.asar.unpacked`) and embeds the matching-architecture Linux CLI archive as `resources/wsl-runtime.tar.gz` + SHA-256 sidecar (passed via `--wsl-runtime`). Avoid whole-package smart unpacking (keeps unpacked file counts and NSIS differential blockmaps bounded). `scripts/build-desktop-artifact.ts` enforces all structural, native-load, and WSL archive checks at build time.

## Apple signing and notarization (macOS)

Builds stay unsigned until Ofiniti has an Apple Developer ID and a Windows signing certificate. Signed local builds take `--signed` and read `T3CODE_APPLE_TEAM_ID`, `T3CODE_MACOS_PROVISIONING_PROFILE`, and optionally `T3CODE_CLERK_PASSKEY_RP_DOMAINS`.
