import type { MenuAction } from "@react-native-menu/menu";
import type { ThreadArtifactLink } from "@t3tools/contracts";

export const OPEN_ARTIFACT_PREFIX = "open:";
export const REMOVE_ARTIFACT_PREFIX = "remove:";

/** The row menu for a thread's artifacts: open each, and, with operate access, remove one. */
export function buildThreadArtifactMenuActions(input: {
  readonly artifacts: ReadonlyArray<ThreadArtifactLink>;
  readonly canRemove: boolean;
  readonly removeTitle: string;
}): MenuAction[] {
  const open = input.artifacts.map((artifact): MenuAction => ({
    id: `${OPEN_ARTIFACT_PREFIX}${artifact.url}`,
    title: artifact.title,
    image: "macwindow",
  }));
  if (!input.canRemove) return open;
  return [
    ...open,
    {
      id: "remove",
      title: input.removeTitle,
      image: "trash",
      attributes: { destructive: true },
      subactions: input.artifacts.map((artifact) => ({
        id: `${REMOVE_ARTIFACT_PREFIX}${artifact.url}`,
        title: artifact.title,
        attributes: { destructive: true },
      })),
    },
  ];
}
