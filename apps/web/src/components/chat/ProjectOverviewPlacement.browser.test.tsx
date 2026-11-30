import { createMemoryHistory } from "@tanstack/react-router";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import {
  deriveLogicalProjectKeyFromSettings,
  selectProjectGroupingSettings,
} from "@t3tools/client-runtime/state/project-grouping";
import {
  ORCHESTRATION_V2_WS_METHODS,
  ProjectId,
  ThreadId,
  WS_METHODS,
  type OrchestrationV2ThreadLaunchInput,
  type PullRequestListInput,
} from "@t3tools/contracts";
import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import type * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { AppRoot } from "~/AppRoot";
// The route loads ChatView lazily; importing it here keeps its first transform out of the timeout.
import "~/components/ChatView";
import { DraftId, useComposerDraftStore } from "~/composerDraftStore";
import { __setClientSettingsForTests } from "~/hooks/useSettings";
import { getRouter } from "~/router";
import {
  ENVIRONMENT_ID,
  PROJECT_ID,
  answerRpc,
  installFakeEnvironment,
  type FakeDriver,
} from "../../../test/fakeEnvironment";
import { render } from "../../../test/render";

vi.mock(
  "../../../../../packages/client-runtime/src/connection/driver.ts",
  async (importOriginal) => {
    const [actual, { fakeDriver }, Layer] = await Promise.all([
      importOriginal<{ readonly ConnectionDriver: Context.Key<unknown, FakeDriver> }>(),
      import("../../../test/fakeEnvironment"),
      import("effect/Layer"),
    ]);
    return { ...actual, layer: Layer.succeed(actual.ConnectionDriver, fakeDriver) };
  },
);

vi.mock(import("~/rpc/requestLatencyState"), async (original) => ({
  ...(await original()),
  trackRpcRequestSent: () => {},
}));

const SCRATCH_PROJECT_ID = ProjectId.make("project-scratch");

// The app keeps its first connection for the whole file, so every test serves the same projects.
function installEnvironment(): Disposable {
  return installFakeEnvironment([], {
    extraProjects: [{ id: SCRATCH_PROJECT_ID, title: "scratch" }],
    scratchWorkspaceRoot: "/workspace/scratch",
  });
}

async function openDraft(projectId: ProjectId, name: string) {
  __setClientSettingsForTests({
    ...DEFAULT_CLIENT_SETTINGS,
    onboardingCompletedAt: "2026-01-01T00:00:00.000Z",
  });
  const draftId = DraftId.make(`draft-${name}`);
  // Seeded under the key the app files a project's draft by, as a new thread would be.
  const logicalProjectKey = deriveLogicalProjectKeyFromSettings(
    {
      environmentId: ENVIRONMENT_ID,
      id: projectId,
      workspaceRoot: `/workspace/${name === "scratch" ? "scratch" : "render"}`,
      repositoryIdentity: null,
    },
    selectProjectGroupingSettings(DEFAULT_CLIENT_SETTINGS),
  );
  useComposerDraftStore
    .getState()
    .setLogicalProjectDraftThreadId(
      logicalProjectKey,
      scopeProjectRef(ENVIRONMENT_ID, projectId),
      draftId,
      { threadId: ThreadId.make(`thread-${name}`) },
    );
  const router = getRouter(createMemoryHistory({ initialEntries: [`/draft/${draftId}`] }));
  await router.load();
  return render(<AppRoot router={router} />, {
    // AppRoot brings its own router.
    router: false,
  });
}

const overview = () => document.querySelector("[data-project-overview]");

it("shows a project's open pull requests above the composer until the thread starts", async () => {
  using _environment = installEnvironment();
  using _list = answerRpc(WS_METHODS.pullRequestsList, () =>
    Effect.succeed({
      viewers: {},
      providers: [
        {
          host: "github.com",
          kind: "github",
          searchesOnHost: true,
          projectCount: 1,
          configured: true,
          detail: null,
        },
      ],
      entries: [
        {
          provider: "github",
          host: "github.com",
          projectId: PROJECT_ID,
          projectTitle: "render",
          repository: "owner/repo",
          number: 42,
          title: "Add the page",
          url: "https://github.com/owner/repo/pull/42",
          author: { login: "octocat", name: null, avatarUrl: null },
          headBranch: "feat/page",
          baseBranch: "main",
          state: "open",
          isDraft: false,
          mergeability: "mergeable",
          additions: 0,
          deletions: 0,
          createdAt: "2026-11-07T00:00:00.000Z",
          updatedAt: "2026-11-07T00:00:00.000Z",
          viewerReviewRequested: false,
          labels: [],
        },
      ],
      errors: [],
      truncated: false,
      nextCursors: {},
    }),
  );
  const launches: OrchestrationV2ThreadLaunchInput[] = [];
  using _launch = answerRpc(
    ORCHESTRATION_V2_WS_METHODS.launchThread,
    (input: OrchestrationV2ThreadLaunchInput) => {
      launches.push(input);
      return Effect.never;
    },
  );
  await using _app = await openDraft(PROJECT_ID, "project");

  const summary = page.getByRole("region", { name: "Open pull requests" });
  await expect.element(summary.getByText("Add the page")).toBeVisible();
  await expect.element(page.getByTestId("composer-editor")).toBeVisible();
  const summaryBox = summary.element().getBoundingClientRect();
  const composerBox = page.getByTestId("composer-editor").element().getBoundingClientRect();
  expect(summaryBox.bottom).toBeLessThanOrEqual(composerBox.top);

  const editor = page.getByTestId("composer-editor");
  await userEvent.click(editor);
  await userEvent.keyboard("Look at the open pull requests{Enter}");

  await vi.waitFor(() => expect(launches).toHaveLength(1), { timeout: 5_000 });
  // The first message ends the empty state, and the overview with it.
  await vi.waitFor(() => expect(overview()).toBeNull());
});

it("leaves a draft without a project as it was", async () => {
  using _environment = installEnvironment();
  const lists: PullRequestListInput[] = [];
  using _list = answerRpc(WS_METHODS.pullRequestsList, (input: PullRequestListInput) => {
    lists.push(input);
    return Effect.never;
  });
  await using _app = await openDraft(SCRATCH_PROJECT_ID, "scratch");

  await expect.element(page.getByText("What should we work on?")).toBeVisible();
  expect(overview()).toBeNull();
  expect(lists.filter((input) => input.projectId === SCRATCH_PROJECT_ID)).toEqual([]);
});
