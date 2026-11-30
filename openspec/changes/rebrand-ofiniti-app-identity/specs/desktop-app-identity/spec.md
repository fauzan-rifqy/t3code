# Spec Delta

## Purpose

The installed desktop app identifies itself to the operating system and to the user as Ofiniti Code, with Ofiniti-owned ids, names and URL schemes, on macOS, Windows and Linux.

## ADDED Requirements

### Requirement: Installed name

Desktop builds SHALL install and appear in the operating system as "Ofiniti Code". Nightly builds SHALL appear as "Ofiniti Code (Nightly)" and the development runtime as "Ofiniti Code (Dev)". This covers the macOS app bundle and Dock, the Windows Start menu and taskbar, and the Linux launcher.

#### Scenario: macOS install

- **WHEN** the user installs the prod DMG
- **THEN** Finder shows "Ofiniti Code.app" in Applications and the Dock shows "Ofiniti Code"

#### Scenario: Dev runtime

- **WHEN** a developer runs `vp run dev:desktop`
- **THEN** the running app is named "Ofiniti Code (Dev)"

### Requirement: App ids

The desktop app SHALL use `com.ofiniti.code` as its bundle and app id, and `com.ofiniti.code.dev` for development. On Windows, the AppUserModelID SHALL be the matching Ofiniti id. On Linux, the desktop entry file name and the WM class SHALL be Ofiniti's, so launchers group the running window with its entry.

#### Scenario: Linux launcher grouping

- **WHEN** the user starts Ofiniti Code from the Linux launcher
- **THEN** the running window is grouped under the Ofiniti Code launcher entry, not a separate icon

### Requirement: Installer and package names

Installer and package files SHALL be named `Ofiniti-Code-<version>-<arch>.<ext>` (nightly AppImage `Ofiniti-Code-Nightly-<arch>.AppImage`). The Linux executable SHALL be `ofiniti-code`. Linux packages SHALL carry Ofiniti as the maintainer and Ofiniti metainfo, and SHALL keep the license file. No installer metadata SHALL name T3 Tools or a `t3.codes` address.

#### Scenario: macOS artifact

- **WHEN** a release build for macOS arm64 version 1.2.0 finishes
- **THEN** the DMG is named `Ofiniti-Code-1.2.0-arm64.dmg`

### Requirement: URL scheme

The desktop app SHALL register and handle `ofiniti-code://` links, and `ofiniti-code-dev://` for development. It SHALL no longer register `t3code://` or `t3code-dev://`. Any link the app builds for itself SHALL use the new scheme.

#### Scenario: Opening an app link

- **WHEN** the user opens an `ofiniti-code://` link while Ofiniti Code is installed
- **THEN** Ofiniti Code opens and handles it

#### Scenario: Old scheme

- **WHEN** a `t3code://` link is opened on a machine that has only Ofiniti Code
- **THEN** Ofiniti Code does not claim it
