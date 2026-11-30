# Spec Delta

## Purpose

Ofiniti Code builds come from Ofiniti's own pipeline, and an installed app updates only from a feed Ofiniti set on purpose. Until such a feed exists, installs are manual.

## ADDED Requirements

### Requirement: Explicit update feed

A desktop build SHALL get an update feed only when one is configured for that build on purpose. The repository a build runs in SHALL NOT become its update feed. A build without a configured feed SHALL never contact GitHub or any other host to check for updates.

#### Scenario: CI build in the Ofiniti repository

- **WHEN** a release build runs in the private Ofiniti repository with no feed configured
- **THEN** the built app has no update feed and makes no update requests

#### Scenario: Feed configured

- **WHEN** a build sets the update feed explicitly
- **THEN** the built app checks that feed and no other

### Requirement: Manual install state

When a build has no update feed, the app's update controls SHALL say that this build is updated by installing a new version, and SHALL NOT offer to check for or download updates.

#### Scenario: Settings without a feed

- **WHEN** the user opens the update section in settings on a build without a feed
- **THEN** it says updates are installed manually and shows no "Check for updates" action

### Requirement: No publishing to T3's accounts

The repository's CI SHALL NOT contain workflows that publish to, deploy to or sign with T3's accounts, stores or services. That covers desktop releases and previews, relay deploys and previews, AUR, and Expo/EAS and APK builds. The checks workflow SHALL keep running.

#### Scenario: Workflow list

- **WHEN** someone lists `.github/workflows`
- **THEN** no workflow references `pingdotgg`, T3 signing or store secrets, or `t3.codes` deploy targets, and the checks workflow is still present
