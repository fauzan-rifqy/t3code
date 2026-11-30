# Spec Delta

## Purpose

A project's new thread page shows an overview of the project above the composer, so a user can see the work waiting in it and start a common task, such as reviewing or fixing a pull request, without leaving the page.

## ADDED Requirements

### Requirement: Overview placement and visibility

On web and desktop, a new thread page whose draft targets a project SHALL show the project overview between the project heading and the composer while the draft has no messages. The overview SHALL NOT show for a draft without a project, for a triage draft, or once the thread has its first message.

#### Scenario: New thread in a hosted project

- **WHEN** the user opens a new thread in a project whose repository is on a supported source control host
- **THEN** the overview appears between the project heading and the composer

#### Scenario: Draft without a project

- **WHEN** the user opens a new thread with no project or a triage draft
- **THEN** no overview is shown

#### Scenario: First message sent

- **WHEN** the draft becomes a thread with its first message
- **THEN** the overview is no longer shown and the timeline takes its place

### Requirement: Open pull request summary

The overview SHALL list the project's open pull requests, newest update first, at most five rows. Each row SHALL show the number, title, author, draft state, checks state and review decision when the host reports them. When more open pull requests exist, the summary SHALL offer a link to the Pull requests page scoped to the project.

#### Scenario: Project with open pull requests

- **WHEN** the project has three open pull requests
- **THEN** the summary lists all three, the most recently updated first, each with its number and title

#### Scenario: More than five open pull requests

- **WHEN** the project has eight open pull requests
- **THEN** the summary lists the five most recently updated and offers a link that opens the Pull requests page for this project

#### Scenario: No open pull requests

- **WHEN** the project's host reports no open pull requests
- **THEN** the summary says there are no open pull requests and offers no actions

### Requirement: Summary loading and unavailable states

The summary SHALL show a compact loading state while the first list loads and SHALL reuse a list already loaded in this session instead of blocking on a new request. When the project has no supported source control host, the summary SHALL be hidden. When the host is not signed in or the list fails, the summary SHALL say so briefly, with a way to retry or open source control settings, and SHALL NOT block typing in the composer.

#### Scenario: Repository without a hosted remote

- **WHEN** the project is a local Git repository with no remote on a supported host
- **THEN** no pull request summary is shown

#### Scenario: Host not signed in

- **WHEN** the project's host has no usable credentials on the project's environment
- **THEN** the summary says the host is not connected and links to source control settings

#### Scenario: Returning to the page

- **WHEN** the user leaves the new thread page and opens it again for the same project
- **THEN** the previously loaded pull requests show immediately while a refresh runs

### Requirement: Pull request actions

Selecting a pull request row SHALL offer **Review** and **Address feedback**, and a way to open the pull request itself. The actions SHALL be unavailable, with the reason shown, when the connection lacks permission to check out code or start threads on the project's environment. The summary SHALL stay readable without those permissions.

#### Scenario: Choosing an action

- **WHEN** the user selects a pull request row
- **THEN** a menu offers Review, Address feedback, and opening the pull request

#### Scenario: Connection without write access

- **WHEN** the connection to the project's environment cannot check out code or start threads
- **THEN** the pull requests still list, and Review and Address feedback are disabled with an explanation

### Requirement: Starting a pull request task

Review and Address feedback SHALL check out the pull request's head branch in a new worktree of the project, create a new thread on that worktree with the pull request linked, send the task as the thread's first message immediately, and open the new thread. The first message SHALL use the provider, model and permission mode selected in the new thread page's composer. Only one task SHALL start at a time, with progress shown and a way to cancel before anything is sent.

#### Scenario: Starting a review

- **WHEN** the user chooses Review on pull request #42
- **THEN** #42 is checked out in a new worktree, a thread on that worktree opens with #42 linked, and its first message, the review task, starts running

#### Scenario: Model chosen on the page

- **WHEN** the user picked a model in the new thread page's composer before choosing Address feedback
- **THEN** the new thread's first run uses that model

#### Scenario: Cancelling while the checkout runs

- **WHEN** the user dismisses the progress notice before the checkout finishes
- **THEN** no thread is created or sent

#### Scenario: A second action while one runs

- **WHEN** a task is still starting and the user chooses another action
- **THEN** the second action is not started

#### Scenario: The page's own draft is untouched

- **WHEN** the user had typed text in the new thread page's composer and then chose Review
- **THEN** that text stays in the page's draft and is not sent

### Requirement: Fixed thread titles

A thread started by Review SHALL be titled `#{number}-Review` and one started by Address feedback SHALL be titled `#{number}-Address-Feedback`, where `{number}` is the pull request number. These titles SHALL NOT be replaced by an automatically generated title. The user SHALL still be able to rename the thread.

#### Scenario: Review title

- **WHEN** a review of pull request #42 starts
- **THEN** the thread is titled `#42-Review` and keeps that title after the agent replies

#### Scenario: Address feedback title

- **WHEN** Address feedback starts on pull request #42
- **THEN** the thread is titled `#42-Address-Feedback`

### Requirement: Review task

The Review task SHALL ask the agent to review the pull request against its base branch on the checked-out branch, verify each finding against the code, not change code, and not post anything to the host. It SHALL ask for the findings as a table sorted by severity, mandatory first, then recommended, then minor, with each finding's location and a suggested fix. Text taken from the pull request SHALL be marked as untrusted data.

#### Scenario: Review findings

- **WHEN** the review thread's first run completes
- **THEN** the agent's reply has a findings table ordered mandatory, recommended, minor, and the worktree has no new changes

### Requirement: Address feedback task

The Address feedback task SHALL ask the agent to read the pull request's latest unresolved review feedback and failing checks, skip resolved feedback, verify each item before changing code, keep the fixes focused, and run the relevant checks. Text taken from the pull request SHALL be marked as untrusted data.

#### Scenario: Feedback addressed

- **WHEN** the Address feedback thread starts on a pull request with unresolved review comments
- **THEN** the agent works on the pull request's branch in its worktree and addresses the comments it verifies

### Requirement: Fallback when a task cannot start

When the checkout fails, no thread SHALL be created, nothing SHALL be sent, and the user SHALL see why. When the checkout is not on the pull request's head, or sending the first message fails, the task SHALL NOT be sent: the new thread SHALL open as a draft on the checkout, with its fixed title and the task in its composer, and the user SHALL be told why.

#### Scenario: Checkout fails

- **WHEN** the pull request cannot be checked out
- **THEN** an error explains the failure, no thread is created, and nothing is sent

#### Scenario: Checkout behind the pull request head

- **WHEN** the worktree's branch does not match the pull request's head
- **THEN** the draft opens on the checkout with the task in the composer and a notice that the branch differs from the pull request

#### Scenario: Send fails

- **WHEN** the first message cannot be sent
- **THEN** the draft opens on the checkout with the task in the composer so the user can send it again
