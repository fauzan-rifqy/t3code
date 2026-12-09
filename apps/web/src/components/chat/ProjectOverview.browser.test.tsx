import { EnvironmentId, ProjectId, SourceControlProviderKind } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import type {
  EnvironmentPullRequestEntry,
  MergedPullRequestList,
} from "../pullRequest/pullRequestList.logic";
import { OpenPullRequestSummary, type PullRequestTaskControls } from "./ProjectOverview";

const environmentId = EnvironmentId.make("environment");
const projectId = ProjectId.make("project");

const github = {
  host: "github.com",
  kind: SourceControlProviderKind.make("github"),
  searchesOnHost: true,
  projectCount: 1,
  configured: true,
  detail: null,
};

function pullRequest(number: number, updatedAt: string): EnvironmentPullRequestEntry {
  return {
    environmentId,
    provider: SourceControlProviderKind.make("github"),
    host: "github.com",
    projectId,
    projectTitle: "widgets",
    repository: "owner/widgets",
    number,
    title: `Change number ${number}`,
    url: `https://github.com/owner/widgets/pull/${number}`,
    author: { login: "octocat", name: null, avatarUrl: null },
    headBranch: `feat/change-${number}`,
    baseBranch: "main",
    state: "open",
    isDraft: false,
    mergeability: "mergeable",
    additions: 0,
    deletions: 0,
    createdAt: updatedAt,
    updatedAt,
    viewerReviewRequested: false,
    labels: [],
    checksState: "failing",
    reviewDecision: "changes-requested",
  } as unknown as EnvironmentPullRequestEntry;
}

function listOf(
  entries: ReadonlyArray<EnvironmentPullRequestEntry>,
  overrides: Partial<MergedPullRequestList> = {},
): MergedPullRequestList {
  return {
    viewers: {},
    providers: [github],
    refinedProjectKeys: new Set(),
    entries,
    errors: [],
    truncated: false,
    nextCursors: {},
    truncatedEnvironments: [],
    ...overrides,
  };
}

function setup(overrides: Partial<Parameters<typeof OpenPullRequestSummary>[0]> = {}) {
  const tasks: PullRequestTaskControls = {
    start: vi.fn(),
    pending: null,
    disabledReason: null,
  };
  const props = {
    data: listOf([]),
    error: null,
    isPending: false,
    tasks,
    onRetry: vi.fn(),
    onViewAll: vi.fn(),
    onOpenSettings: vi.fn(),
    onOpenPullRequest: vi.fn(),
    ...overrides,
  };
  return props;
}

const summary = (screen: { getByRole: typeof page.getByRole }) =>
  screen.getByRole("region", { name: "Open pull requests" });

it("lists the five newest open pull requests and offers the rest", async () => {
  const props = setup({
    data: listOf([
      pullRequest(1, "2026-11-01T00:00:00.000Z"),
      pullRequest(6, "2026-11-06T00:00:00.000Z"),
      pullRequest(3, "2026-11-03T00:00:00.000Z"),
      pullRequest(5, "2026-11-05T00:00:00.000Z"),
      pullRequest(2, "2026-11-02T00:00:00.000Z"),
      pullRequest(4, "2026-11-04T00:00:00.000Z"),
    ]),
  });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  const section = summary(screen);
  await expect.element(section.getByText("Change number 6")).toBeVisible();
  const order = [...section.element().querySelectorAll("li")].map(
    (row) => row.textContent?.match(/Change number (\d)/u)?.[1],
  );
  expect(order).toEqual(["6", "5", "4", "3", "2"]);
  await expect.element(section.getByText("5+")).toBeVisible();

  await userEvent.click(section.getByRole("button", { name: "View all" }));
  expect(props.onViewAll).toHaveBeenCalledOnce();
});

it("counts a short list exactly", async () => {
  const props = setup({ data: listOf([pullRequest(9, "2026-11-09T00:00:00.000Z")]) });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  await expect.element(summary(screen).getByText("Change number 9")).toBeVisible();
  await expect.element(summary(screen).getByText("1", { exact: true })).toBeVisible();
});

it("says when a hosted project has no open pull requests", async () => {
  const props = setup();
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  await expect.element(summary(screen).getByText("No open pull requests.")).toBeVisible();
  expect(summary(screen).getByRole("button", { name: "View all" }).query()).toBeNull();
});

it("shows nothing for a repository without a hosted remote", async () => {
  const props = setup({ data: listOf([], { providers: [] }) });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  expect(screen.container.querySelector("[data-slot=project-overview-section]")).toBeNull();
});

it("shows a placeholder while the first list loads", async () => {
  const props = setup({ data: null, isPending: true });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  await expect.element(summary(screen)).toHaveAttribute("aria-busy", "true");
});

it("points a host without credentials to source control settings", async () => {
  const props = setup({ data: listOf([], { providers: [{ ...github, configured: false }] }) });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  await expect
    .element(
      summary(screen).getByText("Connect github.com to see this project's open pull requests."),
    )
    .toBeVisible();
  await userEvent.click(summary(screen).getByRole("button", { name: "Settings" }));
  expect(props.onOpenSettings).toHaveBeenCalledOnce();
});

it("offers a retry when the list fails, before or after a first answer", async () => {
  const failed = setup({ data: null, error: { message: "GitHub is rate limiting this machine." } });
  await using first = await render(<OpenPullRequestSummary {...failed} />);
  await expect.element(summary(first).getByText(/rate limiting this machine/u)).toBeVisible();
  await userEvent.click(summary(first).getByRole("button", { name: "Retry" }));
  expect(failed.onRetry).toHaveBeenCalledOnce();

  const unreadable = setup({
    data: listOf([], {
      errors: [{ environmentId, projectId, projectTitle: "widgets", message: "Not found" }],
    } as Partial<MergedPullRequestList>),
  });
  await using second = await render(<OpenPullRequestSummary {...unreadable} />);
  await expect.element(summary(second).getByText("Not found")).toBeVisible();
  await userEvent.click(summary(second).getByRole("button", { name: "Retry" }));
  expect(unreadable.onRetry).toHaveBeenCalledOnce();
});

it("starts Review or Address feedback, or opens the pull request, from a row", async () => {
  const entry = pullRequest(42, "2026-11-07T00:00:00.000Z");
  const props = setup({ data: listOf([entry]) });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  await userEvent.click(summary(screen).getByText("Change number 42"));
  const review = page.getByRole("menuitem", { name: /^Review/u });
  await expect.element(review).toBeVisible();
  expect(review.element().textContent).toContain("#42-Review");
  await userEvent.click(review);
  expect(props.tasks.start).toHaveBeenLastCalledWith(entry, "review");

  await userEvent.click(summary(screen).getByText("Change number 42"));
  const feedback = page.getByRole("menuitem", { name: /^Address feedback/u });
  await expect.element(feedback).toBeVisible();
  expect(feedback.element().textContent).toContain("#42-Address-Feedback");
  await userEvent.click(feedback);
  expect(props.tasks.start).toHaveBeenLastCalledWith(entry, "address-feedback");

  await userEvent.click(summary(screen).getByText("Change number 42"));
  await userEvent.click(page.getByRole("menuitem", { name: "Open pull request" }));
  expect(props.onOpenPullRequest).toHaveBeenCalledWith(entry);
});

it("keeps the list readable but the actions off without permission", async () => {
  const props = setup({
    data: listOf([pullRequest(42, "2026-11-07T00:00:00.000Z")]),
    tasks: {
      start: vi.fn(),
      pending: null,
      disabledReason: "This connection can't check out code or start threads on this machine.",
    },
  });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  await userEvent.click(summary(screen).getByText("Change number 42"));
  const review = page.getByRole("menuitem", { name: /^Review/u });
  await expect.element(review).toHaveAttribute("aria-disabled", "true");
  expect(review.element().textContent).toContain("can't check out code or start threads");
  await expect
    .element(page.getByRole("menuitem", { name: /^Address feedback/u }))
    .toHaveAttribute("aria-disabled", "true");
  expect(props.tasks.start).not.toHaveBeenCalled();
});

it("marks the row whose task is starting and holds the other actions", async () => {
  const entry = pullRequest(42, "2026-11-07T00:00:00.000Z");
  const props = setup({
    data: listOf([entry, pullRequest(43, "2026-11-06T00:00:00.000Z")]),
    tasks: { start: vi.fn(), pending: { url: entry.url, kind: "review" }, disabledReason: null },
  });
  await using screen = await render(<OpenPullRequestSummary {...props} />);

  const rows = summary(screen).getByRole("button", { name: /Change number/u });
  await expect.element(rows.first()).toHaveAttribute("aria-busy", "true");
  await expect.element(rows.nth(1)).not.toHaveAttribute("aria-busy");
  await userEvent.click(summary(screen).getByText("Change number 43"));
  await expect
    .element(page.getByRole("menuitem", { name: /^Review/u }))
    .toHaveAttribute("aria-disabled", "true");
});
