# Spec Delta

## Purpose

Ofiniti Code sends usage telemetry only to an analytics destination Ofiniti chose and configured, never to T3's, and users can still turn it off.

## ADDED Requirements

### Requirement: No built-in third-party destination

The app SHALL NOT ship with a built-in analytics key or host. In particular, T3's PostHog project key and `ingest.t3.codes` SHALL be removed. When no key and host are configured for a build or its environment, the server SHALL send no telemetry, and it SHALL make no network request to any analytics host.

#### Scenario: Default build

- **WHEN** a user runs a build with no telemetry key or host configured
- **THEN** no telemetry events are sent and no request is made to `ingest.t3.codes` or any other analytics host

### Requirement: Opt-in configuration

When a build or environment configures both an analytics key and a host, telemetry SHALL be sent only to that host. Every existing opt-out SHALL still turn it off: the telemetry setting, `DO_NOT_TRACK`, a managed policy and CI detection.

#### Scenario: Configured and opted out

- **WHEN** a key and host are configured and the user has turned telemetry off
- **THEN** no events are sent

#### Scenario: Only a host configured

- **WHEN** a host is configured without a key
- **THEN** no events are sent

### Requirement: Telemetry docs match behaviour

The user docs on telemetry SHALL describe that Ofiniti Code sends nothing unless Ofiniti configured a destination, and how to turn it off when one is configured.

#### Scenario: Reading the telemetry page

- **WHEN** a user reads the telemetry page in the docs
- **THEN** it does not mention T3 or `t3.codes` as a destination
