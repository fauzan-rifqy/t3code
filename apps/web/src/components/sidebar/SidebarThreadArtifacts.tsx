import type { ScopedThreadRef, ThreadArtifactLink } from "@t3tools/contracts";
import { part, plural, useGT } from "gt-react";
import { AppWindowIcon } from "lucide-react";

import { ThreadArtifactList, useOpenThreadArtifact } from "../artifacts/ThreadArtifactList";
import { ThreadLinkBadge } from "../ThreadStatusIndicators";
import { InlineButton } from "../ui/button";

/**
 * The claude.ai Artifacts the agent published from a thread: a count on its sidebar row that
 * opens the newest, listed in the badge's hover card.
 */
export function SidebarThreadArtifactsBadge({
  artifacts,
  threadRef,
  onOpenedInPanel,
}: {
  artifacts: ReadonlyArray<ThreadArtifactLink>;
  threadRef: ScopedThreadRef;
  /** The browser panel shows beside its thread, so the row switches to it. */
  onOpenedInPanel: () => void;
}) {
  const gt = useGT();
  const open = useOpenThreadArtifact(threadRef);
  if (artifacts.length === 0) return null;
  const label = gt`${plural(
    { count: artifacts.length },
    {
      one: part`${{ count: artifacts.length }} published artifact`,
      other: part`${{ count: artifacts.length }} published artifacts`,
    },
  )}`;
  return (
    <ThreadLinkBadge
      control={
        <InlineButton
          aria-label={label}
          data-testid={`sidebar-artifacts-${threadRef.threadId}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={async (event) => {
            const latest = artifacts[0];
            if (latest === undefined) return;
            if ((await open(event, latest.url)) === "panel") onOpenedInPanel();
          }}
        />
      }
      Icon={AppWindowIcon}
      toneClassName="text-muted-foreground"
      text={artifacts.length}
    >
      <ThreadArtifactList
        artifacts={artifacts}
        threadRef={threadRef}
        onOpenedInPanel={onOpenedInPanel}
      />
    </ThreadLinkBadge>
  );
}
