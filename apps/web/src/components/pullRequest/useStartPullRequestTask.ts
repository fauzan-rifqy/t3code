import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { sourceControlClients } from "@t3tools/client-runtime/source-control-clients";
import {
  AuthOrchestrationOperateScope,
  AuthSourceControlWriteScope,
  type EnvironmentId,
  type PullRequestListEntry,
} from "@t3tools/contracts";
import { msg } from "gt-react";
import { useRef, useState } from "react";

import { requestComposerAutoSubmit } from "~/composerAutoSubmit";
import { type DraftId, useComposerDraftStore } from "~/composerDraftStore";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { m } from "~/i18n/messages";
import { useEnvironmentScopeDenied } from "~/state/session";
import { usePreparePullRequestThreadAction } from "~/state/sourceControlActions";

import { toastManager } from "../ui/toast";
import { offHeadPullRequestCheckoutToast } from "./pullRequestCheckoutToast";
import {
  buildAddressFeedbackTask,
  buildReviewPullRequestTask,
  pullRequestTaskThreadTitle,
  type PullRequestTaskKind,
} from "./pullRequestDetail.logic";
import {
  checkoutFailureToast,
  checkoutPullRequestIntoDraft,
  writeHandoffToComposer,
} from "./usePullRequestActions";

export type PullRequestTaskEntry = Pick<
  PullRequestListEntry,
  | "provider"
  | "projectId"
  | "number"
  | "title"
  | "url"
  | "headBranch"
  | "baseBranch"
  | "state"
  | "isDraft"
>;

/**
 * Starts Review or Address feedback on a pull request in a new thread: checks it out in its own
 * worktree, names the thread, puts the task in its composer and has that composer send it. The
 * page's own draft only lends its permission mode; its text is never read or sent.
 */
export function useStartPullRequestTask(input: {
  readonly environmentId: EnvironmentId;
  readonly workspaceRoot: string | null;
  readonly sourceDraftId: DraftId | null;
}) {
  const newThread = useNewThreadHandler();
  const prepareThread = usePreparePullRequestThreadAction({
    environmentId: input.environmentId,
    cwd: input.workspaceRoot,
  });
  const cannotCheckout = useEnvironmentScopeDenied(
    input.environmentId,
    AuthSourceControlWriteScope,
  );
  const cannotStartThreads = useEnvironmentScopeDenied(
    input.environmentId,
    AuthOrchestrationOperateScope,
  );
  // Both tasks check out a worktree of the same project, so one runs at a time.
  const runningRef = useRef(false);
  const [pending, setPending] = useState<{
    readonly url: string;
    readonly kind: PullRequestTaskKind;
  } | null>(null);
  const disabledReason =
    cannotCheckout || cannotStartThreads
      ? m(msg("This connection can't check out code or start threads on this machine."))
      : input.workspaceRoot === null
        ? m(msg("This project's folder isn't available."))
        : null;

  const start = async (entry: PullRequestTaskEntry, kind: PullRequestTaskKind) => {
    if (runningRef.current || disabledReason !== null) return;
    runningRef.current = true;
    setPending({ url: entry.url, kind });
    await run(entry, kind).finally(() => {
      runningRef.current = false;
      setPending(null);
    });
  };

  const run = async (entry: PullRequestTaskEntry, kind: PullRequestTaskKind) => {
    const terminology = (
      sourceControlClients.findByChangeRequestUrl(entry.url) ??
      sourceControlClients.get(entry.provider)
    ).changeRequest;
    const title = pullRequestTaskThreadTitle(entry.number, kind);
    // Read before any navigation: the new draft opens with the project's default mode.
    const sourceRuntimeMode =
      (input.sourceDraftId === null
        ? null
        : useComposerDraftStore.getState().getComposerDraft(input.sourceDraftId)?.runtimeMode) ??
      undefined;
    // Dismissing the loading toast cancels the task before it touches a draft.
    let cancelled = false;
    const toastId = toastManager.add({
      type: "loading",
      title: m(msg("Preparing {title}...", { title })),
      description: m(msg("Checking out #{number} in its own worktree.", { number: entry.number })),
      data: {
        onClose: () => {
          cancelled = true;
        },
      },
    });
    const checkout = await checkoutPullRequestIntoDraft({
      newThread,
      prepare: prepareThread.run,
      projectRef: scopeProjectRef(input.environmentId, entry.projectId),
      url: entry.url,
      mode: "worktree",
      isCancelled: () => cancelled,
    });
    if (checkout._tag === "Cancelled") return;
    if (checkout._tag !== "Ready") {
      toastManager.update(toastId, checkoutFailureToast(checkout, terminology));
      return;
    }
    const { draftId } = checkout.pointed;
    const store = useComposerDraftStore.getState();
    store.setDraftThreadContext(draftId, {
      title,
      ...(sourceRuntimeMode === undefined ? {} : { runtimeMode: sourceRuntimeMode }),
    });
    if (sourceRuntimeMode !== undefined) store.setRuntimeMode(draftId, sourceRuntimeMode);
    writeHandoffToComposer(
      draftId,
      kind === "review" ? buildReviewPullRequestTask(entry) : buildAddressFeedbackTask(entry),
    );
    if (!checkout.prepared.isOnPullRequestHead) {
      // The code under review may not be the pull request's, so the user decides whether to send.
      toastManager.update(toastId, offHeadPullRequestCheckoutToast(terminology));
      return;
    }
    requestComposerAutoSubmit(draftId);
    toastManager.update(toastId, {
      type: "success",
      title: m(msg("Checkout ready")),
      description: m(msg("Sending the task in {title}.", { title })),
    });
  };

  return { start, pending, disabledReason };
}
