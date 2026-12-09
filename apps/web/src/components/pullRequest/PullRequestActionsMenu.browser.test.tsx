import "~/index.css";
import { EnvironmentId, ProjectId } from "@t3tools/contracts";
import { sourceControlClients } from "@t3tools/client-runtime/source-control-clients";
import { Cause } from "effect";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

type CommandResult = { _tag: "Success" } | { _tag: "Failure"; cause: unknown };
const mocks = vi.hoisted(() => ({
  update: vi.fn<(input: unknown) => Promise<CommandResult>>(),
  submitReview: vi.fn<(input: unknown) => Promise<CommandResult>>(),
  reviewSubmitted: vi.fn(),
  notify: vi.fn(),
}));
vi.mock(
  import("~/state/pullRequests"),
  () => ({ pullRequestEnvironment: { update: "update", submitReview: "submitReview" } }) as never,
);
vi.mock(
  import("~/state/use-atom-command"),
  () =>
    ({
      useAtomCommand: (command: unknown) =>
        command === "submitReview" ? mocks.submitReview : mocks.update,
    }) as never,
);

vi.mock(import("../ui/toast"), () => ({ toastManager: { add: mocks.notify } }) as never);
vi.mock(import("~/state/server"), async () => {
  const { Atom } = await import("effect/reactivity");
  return { primaryServerKeybindingsAtom: Atom.make([]) } as never;
});
vi.mock(import("~/browser/useOpenLink"), () => ({ useOpenLink: () => async () => {} }));
vi.mock(import("./PullRequestThreadLinks"), () => ({ PullRequestThreadLinks: () => null }));
vi.mock(
  import("./PullRequestDetailActions"),
  () => ({ ActOnEnvironmentPicker: () => null }) as never,
);

import { render } from "../../../test/render";
import { PullRequestActionsMenu } from "./PullRequestActionsMenu";

const reference = { projectId: ProjectId.make("project"), repository: "owner/repo", number: 7 };
const environmentId = EnvironmentId.make("environment");

type Detail = Parameters<typeof PullRequestActionsMenu>[0]["detail"];

const openDetail: Detail = {
  url: "https://github.com/owner/repo/pull/7",
  state: "open",
  isDraft: false,
  headBranch: "feature",
  maintainerCanModify: true,
  capabilities: {
    diff: true,
    comment: true,
    actions: [],
    mergeMethods: [],
    search: true,
    review: { inlineComment: true, reply: true, resolve: true, verdicts: [] },
    reviewers: { request: true, listCandidates: true },
    edit: { changeRequest: true, comment: true, maintainerEdits: true },
  },
  viewerPermissions: {
    actions: [],
    comment: true,
    resolve: true,
    verdicts: [],
    requestReviewers: true,
    maintainerEdits: true,
  },
};

function setup() {
  mocks.update.mockReset().mockResolvedValue({ _tag: "Success" });
  mocks.submitReview.mockReset().mockResolvedValue({ _tag: "Success" });
  mocks.reviewSubmitted.mockReset();
  mocks.notify.mockReset();
  return (detail: Detail = openDetail, { canWriteSourceControl = true } = {}) => (
    <PullRequestActionsMenu
      environmentId={environmentId}
      reference={reference}
      pullRequestKey="owner/repo/7"
      detail={detail}
      observedAt={1}
      terminology={sourceControlClients.get("github").changeRequest}
      threadRef={null}
      linkThreadRef={null}
      onThreadPickerOpenChange={() => {}}
      refreshing={false}
      refreshFromHost={async () => {}}
      handoff={null}
      attachesToComposer={false}
      askAboutPullRequest={() => {}}
      explainPullRequest={() => {}}
      canFixFindings={false}
      startFixFindings={() => {}}
      handoffLabels={{ fixFindings: "Fix review findings" }}
      canWriteGuide={false}
      guideRunning={false}
      guideWritten={false}
      writeGuide={() => {}}
      pickableEnvironments={[]}
      actingEnvironmentId={environmentId}
      onActingEnvironmentChange={() => {}}
      can={() => false}
      autoMergeArmed={false}
      showsDraftToggle={false}
      showsMergeNow={false}
      showsAutoMerge={false}
      showsMergeMethods={false}
      allowedMergeMethods={[]}
      selectedMergeMethod="squash"
      onSelectMergeMethod={() => {}}
      showsDeleteBranch={false}
      environmentConnected={true}
      canWriteSourceControl={canWriteSourceControl}
      onMaintainerEditsSaved={() => {}}
      headSha="abc123"
      onReviewSubmitted={mocks.reviewSubmitted}
      confirmDeleteBranch={async () => {}}
      pendingAction={null}
      perform={async () => true}
      openOnHostText="Open on GitHub"
      copyReference={() => {}}
    />
  );
}

const approvableDetail: Detail = {
  ...openDetail,
  capabilities: {
    ...openDetail.capabilities,
    review: { ...openDetail.capabilities.review, verdicts: ["comment", "approve"] },
  },
  viewerPermissions: { ...openDetail.viewerPermissions, verdicts: ["comment", "approve"] },
};

it("approves on a confirming second click, pinned to the head on screen", async () => {
  const control = setup();
  await using screen = await render(control(approvableDetail));
  await screen.getByRole("button", { name: "More pull request actions" }).click();
  await page.getByRole("menuitem", { name: "Approve" }).click();
  await expect.element(page.getByRole("menuitem", { name: "Confirm approval?" })).toBeVisible();
  expect(mocks.submitReview).not.toHaveBeenCalled();

  await page.getByRole("menuitem", { name: "Confirm approval?" }).click();
  await vi.waitFor(() => expect(mocks.reviewSubmitted).toHaveBeenCalledOnce());
  expect(mocks.submitReview).toHaveBeenCalledExactlyOnceWith({
    environmentId,
    input: {
      ...reference,
      expectedHeadSha: "abc123",
      verdict: "approve",
      body: "",
      comments: [],
    },
  });
  expect(mocks.notify).toHaveBeenCalledExactlyOnceWith({
    type: "success",
    title: "Pull request approved",
  });
});

it("reports a refused approval and refreshes to show the host's state", async () => {
  const control = setup();
  mocks.submitReview.mockResolvedValueOnce({
    _tag: "Failure",
    cause: Cause.fail(new Error("Pull request head has moved")),
  });
  await using screen = await render(control(approvableDetail));
  await screen.getByRole("button", { name: "More pull request actions" }).click();
  await page.getByRole("menuitem", { name: "Approve" }).click();
  await page.getByRole("menuitem", { name: "Confirm approval?" }).click();
  await vi.waitFor(() => expect(mocks.reviewSubmitted).toHaveBeenCalledOnce());
  expect(mocks.notify).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      type: "error",
      title: "Could not approve the pull request",
      description: "Pull request head has moved",
    }),
  );
});

it.each<[string, Detail, boolean]>([
  [
    "the viewer may not approve, as on their own pull request",
    {
      ...approvableDetail,
      viewerPermissions: { ...approvableDetail.viewerPermissions, verdicts: ["comment"] },
    },
    true,
  ],
  [
    "the host has no approvals",
    {
      ...approvableDetail,
      capabilities: {
        ...approvableDetail.capabilities,
        review: { ...approvableDetail.capabilities.review, verdicts: ["comment"] },
      },
    },
    true,
  ],
  ["the pull request is closed", { ...approvableDetail, state: "closed" }, true],
  ["the connection is read-only", approvableDetail, false],
])("hides Approve when %s", async (_, detail, canWriteSourceControl) => {
  const control = setup();
  await using screen = await render(control(detail, { canWriteSourceControl }));
  await screen.getByRole("button", { name: "More pull request actions" }).click();
  await expect.element(page.getByRole("menuitem", { name: "Open on GitHub" })).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: "Approve" })).not.toBeInTheDocument();
});
