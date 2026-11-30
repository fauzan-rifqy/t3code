import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  AuthOrchestrationOperateScope,
  type ScopedThreadRef,
  type ThreadArtifactLink,
} from "@t3tools/contracts";
import { msg, useGT } from "gt-react";
import { AppWindowIcon, XIcon } from "lucide-react";
import type { MouseEvent } from "react";

import { canOpenLinksInApp } from "~/browser/browserLinkTarget";
import { openUrlInPreview } from "~/browser/openFileInPreview";
import { recordVisitForThread } from "~/browserHistoryStore";
import { m } from "~/i18n/messages";
import { readLocalApi } from "~/localApi";
import { cn } from "~/lib/utils";
import { previewEnvironment } from "~/state/preview";
import { useEnvironmentScope } from "~/state/session";
import { threadEnvironment } from "~/state/threads";
import { useAtomCommand } from "~/state/use-atom-command";

import { readableFailure } from "../pullRequest/pullRequestDetail.logic";
import { PULL_REQUEST_ROW_CLASS, PullRequestRowLines } from "../pullRequest/PullRequestListRow";
import { toastManager } from "../ui/toast";

type OpenedIn = "panel" | "system" | null;

const reportOpenFailure = (cause: unknown) =>
  toastManager.add({
    type: "error",
    title: m(msg("Could not open the artifact")),
    description: readableFailure(cause, m(msg("The link could not be opened."))),
  });

/**
 * Opens an artifact in its thread's browser panel, beside the chat. Cmd-click or Ctrl-click, an
 * environment without the panel, or a panel that fails to open uses the system browser instead.
 */
export function useOpenThreadArtifact(threadRef: ScopedThreadRef) {
  const openPreview = useAtomCommand(previewEnvironment.open, { reportFailure: false });
  return async (event: MouseEvent<HTMLElement>, url: string): Promise<OpenedIn> => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.metaKey && !event.ctrlKey && canOpenLinksInApp(threadRef)) {
      const result = await openUrlInPreview({ threadRef, url, openPreview });
      if (isAtomCommandInterrupted(result)) return null;
      if (result._tag === "Success") {
        recordVisitForThread(threadRef, url);
        return "panel";
      }
      console.error(squashAtomCommandFailure(result));
    }
    const api = readLocalApi();
    if (!api) {
      reportOpenFailure(new Error(m(msg("Link opening is unavailable."))));
      return null;
    }
    try {
      await api.shell.openExternal(url);
      return "system";
    } catch (cause) {
      reportOpenFailure(cause);
      return null;
    }
  };
}

/** A thread's published artifacts, newest first, each opening as `useOpenThreadArtifact` does. */
export function ThreadArtifactList({
  artifacts,
  threadRef,
  onOpenedInPanel,
}: {
  artifacts: ReadonlyArray<ThreadArtifactLink>;
  threadRef: ScopedThreadRef;
  /** Called once an artifact opens in the browser panel, so a caller can show that thread. */
  onOpenedInPanel?: () => void;
}) {
  const gt = useGT();
  const open = useOpenThreadArtifact(threadRef);
  const canRemove = useEnvironmentScope(threadRef.environmentId, AuthOrchestrationOperateScope);
  const unlink = useAtomCommand(threadEnvironment.unlinkArtifact, { reportFailure: false });

  const remove = async (event: MouseEvent<HTMLElement>, artifact: ThreadArtifactLink) => {
    event.preventDefault();
    event.stopPropagation();
    const result = await unlink({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId, url: artifact.url },
    });
    if (result._tag !== "Failure") return;
    toastManager.add({
      type: "error",
      title: m(msg("Could not remove the artifact")),
      description: readableFailure(
        squashAtomCommandFailure(result),
        m(msg("The server refused it.")),
      ),
    });
  };

  return (
    <ul aria-label={gt("Artifacts")} className="m-0 flex list-none flex-col p-0">
      {artifacts.map((artifact) => (
        <li key={artifact.url} className="group/artifact-row flex min-w-0 items-center">
          <a
            href={artifact.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={async (event) => {
              if ((await open(event, artifact.url)) === "panel") onOpenedInPanel?.();
            }}
            className={cn(
              PULL_REQUEST_ROW_CLASS,
              "min-w-0 flex-1 px-2 hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
            )}
          >
            <AppWindowIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <PullRequestRowLines
              number={null}
              title={artifact.title}
              meta={<span className="truncate">claude.ai</span>}
              updatedAt={artifact.publishedAt}
            />
          </a>
          {canRemove ? (
            <button
              type="button"
              aria-label={gt("Remove {title} from this thread", { title: artifact.title })}
              onClick={(event) => void remove(event, artifact)}
              className="ml-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground opacity-0 hover:bg-accent/60 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring group-hover/artifact-row:opacity-100"
            >
              <XIcon aria-hidden className="size-3.5" />
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
