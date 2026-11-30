# Spec Delta

## Purpose

The look the app opens with, and that the "System", "Light" and "Dark" appearance choices show, follows Ofiniti's design system in both light and dark, with its fonts.

## ADDED Requirements

### Requirement: Standard light palette

The standard light appearance SHALL use Ofiniti's light tokens. That means `#EEEEF1` for the sidebar and chrome, `#FCFCFF` for the canvas, white cards and the composer, Ofiniti greyscale borders, `#202028` text with muted text that meets 4.5:1, Purple 500 `#7772F1` for the brand mark and focus ring, Purple 600 `#645EEF` for the accent, primary buttons and send button (Purple 500 is only 3.8:1 under white text), and Ofiniti's Red, Orange and Green scales for errors, warnings and success.

#### Scenario: Fresh install in light mode

- **WHEN** a user opens a fresh install with the system in light mode
- **THEN** the canvas, sidebar, cards and accent use the Ofiniti light colours above

### Requirement: Standard dark palette

The standard dark appearance SHALL use Ofiniti's dark tokens: a `#171E22` canvas, Lilac 800 `#232938` for the sidebar, Lilac 700 `#2F334E` for cards and the composer, `#393B5E` for the selected sidebar row, `#FCFCFF` text with muted text that meets 4.5:1, Purple 500 for the focus ring, and the lighter shades of Ofiniti's status scales for errors, warnings and success.

#### Scenario: Accent in dark mode

- **WHEN** a primary button or the send button shows in dark mode
- **THEN** it uses Purple 400 `#A19DF4` with `#202028` text or icon, because no purple is both 3:1 on the Lilac cards and 4.5:1 under white

#### Scenario: Fresh install in dark mode

- **WHEN** a user opens a fresh install with the system in dark mode
- **THEN** the app shows the navy canvas and lilac panels, not a black canvas

### Requirement: Readable everywhere

Text and controls in both standard appearances SHALL meet 4.5:1 contrast for text and 3:1 for icons and focus indicators. Colours the app derives from the standard palette, such as context chips and code surfaces, SHALL be derived from the Ofiniti palette, not the previous one.

#### Scenario: Muted label on a card

- **WHEN** an 11px muted label sits on a card in either appearance
- **THEN** its contrast against the card is at least 4.5:1

### Requirement: Fonts

On web and desktop, the interface SHALL use Inter as its default sans-serif font and Poppins for the large page headings, such as the new thread heading. Both SHALL be bundled with the app so they render offline and without third-party requests. A font the user chose in Appearance settings SHALL still take precedence. Mobile keeps the platform font.

#### Scenario: Offline desktop

- **WHEN** the desktop app runs with no network
- **THEN** the interface renders in Inter and the new thread heading in Poppins

#### Scenario: User font preference

- **WHEN** the user picked another interface font in Appearance settings
- **THEN** the interface keeps using that font

### Requirement: Every client follows the same standard

Web, desktop and mobile SHALL take the standard palette from the same shared source, so the default look matches across clients. Other built-in themes and custom themes SHALL keep working, with only the colours they do not set falling back to the standard palette.

#### Scenario: Mobile default

- **WHEN** a user opens the mobile app with its default theme
- **THEN** it shows the same Ofiniti accent, surfaces and text colours as the desktop app in the same appearance
