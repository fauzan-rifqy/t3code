import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ProjectId, SourceControlProviderKind, ThreadId } from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import { AsyncResult } from "effect/reactivity";
import { expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import { act, render } from "../../../test/render";
import { takeComposerAutoSubmit } from "~/composerAutoSubmit";
import { DraftId, useComposerDraftStore } from "~/composerDraftStore";
import { ToastProvider } from "../ui/toast";
import { type PullRequestTaskEntry, useStartPullRequestTask } from "./useStartPullRequestTask";

const state = vi.hoisted(() => ({
  newThread: vi.fn(),
  prepareThread: vi.fn(),
}));
vi.mock(import("~/hooks/useHandleNewThread"), () => ({
  useNewThreadHandler: (() => state.newThread) as never,
}));
vi.mock(import("~/state/sourceControlActions"), () => ({
  usePreparePullRequestThreadAction: (() => ({ run: state.prepareThread })) as never,
}));

const environmentId = EnvironmentId.make("environment");
const projectId = ProjectId.make("project");
const projectRef = scopeProjectRef(environmentId, projectId);
const pageDraftId = DraftId.make("draft-page");
const taskDraftId = DraftId.make("draft-task");
const taskThreadId = ThreadId.make("thread-task");
const url = "https://github.com/owner/repo/pull/42";
const entry: PullRequestTaskEntry = {
  provider: SourceControlProviderKind.make("github"),
  projectId,
  number: 42,
  title: "Add the page",
  url,
  headBranch: "feat/page",
  baseBranch: "main",
  state: "open",
  isDraft: false,
};
const checkout = (isOnPullRequestHead: boolean) => ({
  _tag: "Success" as const,
  value: {
    branch: "feat/page",
    worktreePath: "/repo-worktrees/pr-42",
    isOnPullRequestHead,
    pullRequest: { url },
  },
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const store = () => useComposerDraftStore.getState();

function setup() {
  useComposerDraftStore.setState({
    draftsByThreadKey: {},
    draftThreadsByThreadKey: {},
    logicalProjectDraftThreadKeyByLogicalProjectKey: {},
  });
  takeComposerAutoSubmit(taskDraftId);
  state.newThread.mockReset();
  state.prepareThread.mockReset();
  // Like the real handler: the project's empty draft is reused and pointed at the options.
  state.newThread.mockImplementation(async (ref: typeof projectRef, options?: object) => {
    store().setProjectDraftThreadId(ref, taskDraftId, { threadId: taskThreadId, ...options });
    return { draftId: taskDraftId, threadId: taskThreadId };
  });
  // The page the user started from, with words of their own and a permission mode picked.
  store().setProjectDraftThreadId(projectRef, pageDraftId, {
    threadId: ThreadId.make("thread-page"),
  });
  store().setPrompt(pageDraftId, "my own notes");
  store().setRuntimeMode(pageDraftId, "approval-required");
}

function TaskButtons() {
  const { start, pending } = useStartPullRequestTask({
    environmentId,
    workspaceRoot: "/repo",
    sourceDraftId: pageDraftId,
  });
  return (
    <>
      <button type="button" onClick={() => void start(entry, "review")}>
        Review
      </button>
      <button type="button" onClick={() => void start(entry, "address-feedback")}>
        Address feedback
      </button>
      <output>{pending ? `pending ${pending.kind}` : "idle"}</output>
    </>
  );
}

async function renderButtons() {
  setup();
  return render(
    <ToastProvider>
      <TaskButtons />
    </ToastProvider>,
  );
}

it("checks a review out in a worktree and queues its titled task to send", async () => {
  await using screen = await renderButtons();
  state.prepareThread.mockResolvedValueOnce(checkout(true));

  await userEvent.click(screen.getByRole("button", { name: "Review" }));
  await expect.element(screen.getByText("Checkout ready")).toBeVisible();

  expect(state.prepareThread).toHaveBeenCalledWith({
    reference: url,
    mode: "worktree",
    threadId: taskThreadId,
  });
  expect(state.newThread).toHaveBeenLastCalledWith(projectRef, {
    branch: "feat/page",
    worktreePath: "/repo-worktrees/pr-42",
    envMode: "worktree",
  });
  expect(store().getDraftSession(taskDraftId)).toMatchObject({
    title: "#42-Review",
    branch: "feat/page",
    worktreePath: "/repo-worktrees/pr-42",
    envMode: "worktree",
    runtimeMode: "approval-required",
    checkoutPullRequest: { url, branch: "feat/page" },
  });
  const task = store().getComposerDraft(taskDraftId);
  expect(task?.prompt).toMatch(/^Review PR #42\./u);
  expect(task?.runtimeMode).toBe("approval-required");
  expect(task?.reviewComments.map((comment) => comment.pullRequest?.url)).toEqual([url]);
  expect(takeComposerAutoSubmit(taskDraftId)).toBe(true);
  expect(store().getComposerDraft(pageDraftId)?.prompt).toBe("my own notes");
});

it("names an Address feedback thread after its pull request", async () => {
  await using screen = await renderButtons();
  state.prepareThread.mockResolvedValueOnce(checkout(true));

  await userEvent.click(screen.getByRole("button", { name: "Address feedback" }));
  await expect.element(screen.getByText("Checkout ready")).toBeVisible();

  expect(store().getDraftSession(taskDraftId)?.title).toBe("#42-Address-Feedback");
  expect(store().getComposerDraft(taskDraftId)?.prompt).toMatch(
    /^Address the feedback on PR #42\./u,
  );
  expect(takeComposerAutoSubmit(taskDraftId)).toBe(true);
});

it("leaves the task unsent when the checkout is not on the pull request's head", async () => {
  await using screen = await renderButtons();
  state.prepareThread.mockResolvedValueOnce(checkout(false));

  await userEvent.click(screen.getByRole("button", { name: "Review" }));
  await expect
    .element(screen.getByText("Checked out, but not confirmed on the latest commit"))
    .toBeVisible();

  expect(store().getDraftSession(taskDraftId)?.title).toBe("#42-Review");
  expect(store().getComposerDraft(taskDraftId)?.prompt).toMatch(/^Review PR #42\./u);
  expect(takeComposerAutoSubmit(taskDraftId)).toBe(false);
});

it("sends nothing and names nothing when the checkout fails", async () => {
  await using screen = await renderButtons();
  state.prepareThread.mockResolvedValueOnce(
    AsyncResult.failure(Cause.fail(new Error("No such pull request"))),
  );

  await userEvent.click(screen.getByRole("button", { name: "Review" }));
  await expect
    .element(screen.getByText("Could not prepare the pull request checkout"))
    .toBeVisible();

  expect(state.newThread).toHaveBeenCalledTimes(1);
  expect(store().getDraftSession(taskDraftId)?.title).toBeUndefined();
  expect(store().getComposerDraft(taskDraftId)?.prompt ?? "").toBe("");
  expect(takeComposerAutoSubmit(taskDraftId)).toBe(false);
});

it("cancels from the loading toast and starts one task at a time", async () => {
  const prepared = deferred<ReturnType<typeof checkout>>();
  await using screen = await renderButtons();
  state.prepareThread.mockReturnValueOnce(prepared.promise);

  await userEvent.click(screen.getByRole("button", { name: "Review" }));
  await expect.element(screen.getByText("pending review")).toBeVisible();
  // A second action while the first prepares is ignored.
  await userEvent.click(screen.getByRole("button", { name: "Address feedback" }));
  expect(state.prepareThread).toHaveBeenCalledTimes(1);

  const toast = screen.getByRole("dialog", { name: "Preparing #42-Review..." });
  await userEvent.click(toast.getByRole("button", { name: "Dismiss notification" }));
  await expect.element(toast).not.toBeInTheDocument();
  await act(async () => {
    prepared.resolve(checkout(true));
    await prepared.promise;
  });

  await expect.element(screen.getByText("idle")).toBeVisible();
  expect(state.newThread).toHaveBeenCalledTimes(1);
  expect(store().getDraftSession(taskDraftId)?.title).toBeUndefined();
  expect(store().getComposerDraft(taskDraftId)?.prompt ?? "").toBe("");
  expect(takeComposerAutoSubmit(taskDraftId)).toBe(false);
});
