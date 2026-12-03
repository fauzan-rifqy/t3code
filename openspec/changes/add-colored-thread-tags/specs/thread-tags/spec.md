# Spec Delta

## Purpose

Users name and colour tags, put them on threads, and see each thread's tags in every thread list. This lets them spot the threads they marked for a specific reason on any device connected to the same environment.

## ADDED Requirements

### Requirement: Tag as… in every thread menu

Every thread menu SHALL offer **Tag as…**, which opens the tag picker for that thread. This covers the sidebar right-click menu, the chat header's thread menu and the command palette's thread actions on web and desktop, and the thread long-press menu on mobile. Without permission to operate threads in that environment, web and desktop SHALL show the item disabled, and mobile, which hides thread actions a connection cannot run, SHALL leave it out.

#### Scenario: Right-click in the sidebar

- **WHEN** the user right-clicks a thread in the sidebar and chooses **Tag as…**
- **THEN** the tag picker opens for that thread

#### Scenario: Mobile long-press

- **WHEN** the user long-presses a thread row on mobile and chooses **Tag as…**
- **THEN** a tag picker sheet opens for that thread

#### Scenario: Read-only connection

- **WHEN** the client lacks permission to operate threads in the thread's environment
- **THEN** **Tag as…** is shown but disabled on web and desktop, and absent from the mobile menu

### Requirement: Add and remove tags on a thread

The tag picker SHALL list the environment's tags and mark the ones the thread carries. Choosing an unmarked tag SHALL add it to the thread, and choosing a marked tag SHALL remove it from the thread. A thread MAY carry several tags. The picker SHALL stay open after each choice, so several tags can be changed in one visit.

#### Scenario: Add a second tag

- **WHEN** a thread tagged "Review" is opened in the picker and the user chooses "Release blocker"
- **THEN** the thread carries both "Review" and "Release blocker", and the picker stays open with both marked

#### Scenario: Remove a tag from the thread

- **WHEN** the user chooses "Review" on a thread that carries it
- **THEN** "Review" is removed from that thread only, and stays in the tag list

### Requirement: Tag changes reach every client

A tag added to or removed from a thread SHALL be stored by the environment's server. Every client connected to that environment SHALL show the change, whether it connects locally, through a relay or through a tunnel.

#### Scenario: Tag from desktop, view on mobile

- **WHEN** the user tags a thread on desktop while the mobile app is connected to the same environment
- **THEN** the mobile thread list shows the new tag without a reload

### Requirement: Create a tag from the picker

Typing in the picker's field SHALL filter the list, ignoring case. When the trimmed text matches no tag in the list (ignoring case), the picker SHALL offer to create a tag with that exact text and add it to the thread. A tag name SHALL be one line of 1 to 64 characters after trimming. Two names that differ only in case are different tags.

#### Scenario: Create and apply a new tag

- **WHEN** the user types "Needs design" and no listed tag matches, then confirms
- **THEN** a tag "Needs design" joins the tag list and the thread carries it

#### Scenario: Typed text matches an existing tag

- **WHEN** the user types "review" while "Review" is in the list
- **THEN** the picker offers "Review" and no create option, and confirming adds "Review" to the thread

#### Scenario: Name too long

- **WHEN** the typed text is longer than 64 characters after trimming
- **THEN** the picker does not offer to create it and says the name is too long

### Requirement: Tag colours

Each tag SHALL have one colour from a fixed palette of 21: red, orange, yellow, green, teal, blue and purple, each in a light, mid and deep shade. When the picker offers to create a tag, it SHALL preselect a random colour from those that no listed tag uses. If all 21 are in use, it picks from the whole palette. The user SHALL be able to choose any other palette colour before creating the tag.

#### Scenario: Random colour for a new tag

- **WHEN** the user types a new tag name while red-mid and blue-mid are already used
- **THEN** the create option shows a random colour other than red-mid and blue-mid

#### Scenario: Change the colour before creating

- **WHEN** the user picks purple-light in the picker and then creates the tag
- **THEN** the new tag and every chip showing it are purple-light

### Requirement: Per-environment tag list

Each environment SHALL keep its own tag list, with each tag's name and colour. The picker for a thread SHALL show its environment's list, plus any tag that a loaded thread in that environment carries but the list does not record. A tag with no recorded colour SHALL get a colour derived from its name, the same on every client.

#### Scenario: Tag set by another client

- **WHEN** a thread carries the tag "legacy" that the environment's list does not record
- **THEN** "legacy" appears in the picker and on the thread with the same derived colour on every client

#### Scenario: Two environments

- **WHEN** the user creates "Review" on a thread in environment A
- **THEN** the picker for a thread in environment B does not list "Review" unless a thread there carries it

### Requirement: Remove a tag from the list

The picker SHALL let the user remove a tag from the list. Removing it SHALL hide it from the picker's list only. Threads that carry the tag SHALL keep it and keep showing it in its recorded colour. A removed tag SHALL NOT reappear in the list because other threads carry it. A thread's own picker SHALL keep showing a removed tag that thread carries, marked as not in the list, so it can be taken off.

#### Scenario: Remove a tag still used on threads

- **WHEN** the user removes "Spike" from the list while two threads carry it
- **THEN** "Spike" no longer appears in the picker's list, and both threads still show their "Spike" chip in its colour

#### Scenario: Remove a tag the open thread carries

- **WHEN** the user removes "Spike" from the list in the picker of a thread that carries it
- **THEN** that picker keeps showing "Spike" ticked and marked as not in the list, until the user takes it off the thread

### Requirement: Bring a removed tag back

Typing the exact name of a removed tag SHALL offer to add it back, with its recorded colour preselected. Confirming SHALL return it to the list and apply it to the thread. Choosing a different colour first SHALL recolour the tag on every thread that carries it.

#### Scenario: Re-add with its old colour

- **WHEN** the user types "Spike" after removing it, and confirms without changing the colour
- **THEN** "Spike" is back in the list in its previous colour and the thread carries it

#### Scenario: Re-add with a new colour

- **WHEN** the user types "Spike", picks teal-deep, and confirms
- **THEN** "Spike" is back in the list as teal-deep, and every thread showing "Spike" shows it in teal-deep

### Requirement: Tag list changes need settings permission

Creating a tag, removing a tag from the list and bringing one back change the environment's settings. A client that may operate threads but not write the environment's settings SHALL still add and remove listed tags on threads. It SHALL NOT offer to create, remove or bring back tags, and SHALL say why.

#### Scenario: Operate without settings permission

- **WHEN** a client that may operate threads but not write settings types a new tag name
- **THEN** the picker shows no create option and says that changing the tag list needs settings permission

### Requirement: Tag chips in thread lists

Thread rows in the web and desktop sidebar and in mobile thread lists SHALL show a thread's tags as name chips tinted with each tag's colour. One-line rows SHALL show the first tag's chip after the title, then "+N" for any other tags. Rows with a details line (sidebar cards and two-line folder rows) SHALL show up to two chips at its start, then "+N". Mobile rows SHALL show chips under the title. A row's accessible label SHALL name every tag.

#### Scenario: One-line row with two tags

- **WHEN** a thread carrying "Waiting on client" and "Release blocker" is shown as a one-line sidebar row
- **THEN** the row shows a "Waiting on client" chip followed by "+1" after the title

#### Scenario: Sidebar card with three tags

- **WHEN** a thread carrying "Waiting on client", "Release blocker" and "Spike" is shown as a sidebar card
- **THEN** its details line starts with "Waiting on client" and "Release blocker" chips, then "+1"

#### Scenario: Untagged thread

- **WHEN** a thread carries no tags
- **THEN** its row shows no chips and looks as it did before tags existed

#### Scenario: Screen reader

- **WHEN** a screen reader focuses a row whose thread carries "Review"
- **THEN** the announced label includes "Review"

### Requirement: Tag chips stay readable in both themes

Each chip SHALL show the tag's name in text that keeps at least 4.5:1 contrast against the chip's tint, in light and dark themes and in every row state (normal, hover, selected).

#### Scenario: Light shade in the light theme

- **WHEN** a yellow-light tag's chip is shown in the light sidebar
- **THEN** its name is legible at 4.5:1 or better against the chip
