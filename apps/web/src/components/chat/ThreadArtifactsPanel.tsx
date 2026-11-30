import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useGT } from "gt-react";

import { useQuietThreadShell } from "~/state/entities";

import { ThreadArtifactList } from "../artifacts/ThreadArtifactList";
import { ThreadDetailsSection } from "./ThreadDetailsSection";

/** claude.ai Artifacts the agent published from this thread. Hidden while there are none. */
export function ThreadArtifactsPanel(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
}) {
  const gt = useGT();
  const threadRef = { environmentId: props.environmentId, threadId: props.threadId };
  const artifacts = useQuietThreadShell(threadRef)?.artifacts ?? [];
  if (artifacts.length === 0) return null;
  return (
    <ThreadDetailsSection headingId="thread-details-artifacts-heading" title={gt("Artifacts")}>
      <div data-thread-artifacts-panel>
        <ThreadArtifactList artifacts={artifacts} threadRef={threadRef} />
      </div>
    </ThreadDetailsSection>
  );
}
