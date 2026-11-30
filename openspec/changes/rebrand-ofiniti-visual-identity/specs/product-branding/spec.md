# Spec Delta

## Purpose

The product presents itself as Ofiniti Code, an Ofiniti product, everywhere a person, a translator or an agent meets its name or mark, and states factually that it is based on the T3 Code source code without implying any affiliation with T3 Tools.

## ADDED Requirements

### Requirement: Product name

Every user-visible surface SHALL name the product "Ofiniti Code" and the remote access feature "Ofiniti Connect". That covers web, desktop and mobile UI, window and tab titles, notifications, toasts, errors a user can read, the welcome page, settings, every translated locale and the user docs. No user-visible surface SHALL show "T3 Code", "T3 Connect" or "T3 Chat" as this product's name or one of its features.

#### Scenario: Window title

- **WHEN** the user opens the desktop app or the web app
- **THEN** the window or tab title reads "Ofiniti Code", with the release channel label where one applies

#### Scenario: Translated copy

- **WHEN** the interface language is German, Japanese or any other supported locale
- **THEN** copy that names the product shows "Ofiniti Code" and copy that names remote access shows "Ofiniti Connect"

#### Scenario: Search for the old name

- **WHEN** someone searches the shipped UI strings, translations and user docs for "T3 Code" or "T3 Connect"
- **THEN** the only matches are the attribution statement and the license notice

### Requirement: Agent-facing name

Instructions, tool descriptions and other text the app gives to coding agents SHALL call the product "Ofiniti Code", so that agents name it correctly to the user. The model-behaviour evals for that text SHALL pass after the change.

#### Scenario: Agent describes the app

- **WHEN** an agent running in the app is asked which app it is running in
- **THEN** its instructions give the name "Ofiniti Code"

### Requirement: Brand mark

Wherever the app draws its own mark, it SHALL draw the Ofiniti trident. That covers the sidebar header, standalone pages, timeline rows for the app's own events and tool activity for the app's own tools. The sidebar header SHALL show the trident followed by "Ofiniti Code". The mark SHALL use the brand-mark colour, Purple 500 `#7772F1`, and SHALL stay legible in light and dark themes. The T3 glyph SHALL NOT appear.

#### Scenario: Sidebar header

- **WHEN** the sidebar is visible
- **THEN** its header shows the purple trident and the text "Ofiniti Code", and the mark has an accessible name

#### Scenario: App's own timeline event

- **WHEN** the timeline shows an event the app itself produced, such as a lifecycle row
- **THEN** its icon is the trident

### Requirement: App icons and favicons

Each release channel (prod, dev, nightly) SHALL have its own Ofiniti trident icon, and every exported size and format SHALL be generated from that channel's single source. The web favicon, the manifest icons and the splash screen SHALL use the same mark. T3's icon artwork, including the blueprint annotations and the nightly clouds, SHALL NOT appear.

#### Scenario: Prod icon

- **WHEN** the shipped app is installed
- **THEN** its icon is a white trident on Purple 500 `#7772F1`

#### Scenario: Dev build on the dock

- **WHEN** a developer runs the dev desktop build next to an installed prod build
- **THEN** the dev icon is a Purple 300 `#BDBBF7` trident on Lilac 800 `#232938`, distinct from the purple prod icon

#### Scenario: Nightly icon

- **WHEN** a nightly build is installed
- **THEN** its icon is a white trident on a Purple 700 `#564FEE` to Purple 900 `#1209C9` gradient

#### Scenario: Browser tab

- **WHEN** the web app is open in a browser tab
- **THEN** the tab's favicon is the trident

### Requirement: Attribution

The About settings page and the open-source licenses page SHALL state in plain text that Ofiniti Code is based on the T3 Code source code and is not affiliated with or endorsed by T3 Tools, Inc. The MIT license notice of the original project SHALL be kept. The attribution SHALL NOT use a T3 logo or wordmark.

#### Scenario: About page

- **WHEN** the user opens About in settings
- **THEN** it shows the Ofiniti Code name and version, and the plain-text statement of origin and non-affiliation

### Requirement: T3 Chat theme removed

The built-in theme named after T3 Chat SHALL no longer be offered. A stored preference for it, including its legacy dark alias, SHALL resolve to the standard Ofiniti look in the matching appearance, and the stored id SHALL stay reserved so a custom theme cannot capture it.

#### Scenario: Saved T3 Chat preference

- **WHEN** a user whose saved theme was "T3 Chat" opens the updated app
- **THEN** the app shows the standard Ofiniti look, and the theme picker no longer lists "T3 Chat"
