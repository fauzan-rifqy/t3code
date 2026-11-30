import { describe, expect, it } from "vite-plus/test";

import {
  OPEN_ARTIFACT_PREFIX,
  REMOVE_ARTIFACT_PREFIX,
  buildThreadArtifactMenuActions,
} from "./thread-artifacts-menu.logic";

const artifacts = [
  {
    url: "https://claude.ai/code/artifact/newest",
    title: "Error rate dashboard",
    publishedAt: "2026-11-26T10:00:00.000Z",
  },
  {
    url: "https://claude.ai/code/artifact/older",
    title: "Release notes",
    publishedAt: "2026-11-25T10:00:00.000Z",
  },
];

describe("buildThreadArtifactMenuActions", () => {
  it("opens each artifact, newest first, and removes one with operate access", () => {
    const actions = buildThreadArtifactMenuActions({
      artifacts,
      canRemove: true,
      removeTitle: "Remove from thread",
    });
    expect(actions.map((action) => action.title)).toEqual([
      "Error rate dashboard",
      "Release notes",
      "Remove from thread",
    ]);
    expect(actions[0]?.id).toBe(`${OPEN_ARTIFACT_PREFIX}${artifacts[0]!.url}`);
    expect(actions[2]?.subactions?.map((action) => action.id)).toEqual(
      artifacts.map((artifact) => `${REMOVE_ARTIFACT_PREFIX}${artifact.url}`),
    );
    expect(actions[2]?.attributes?.destructive).toBe(true);
  });

  it("offers only opening without operate access", () => {
    const actions = buildThreadArtifactMenuActions({
      artifacts,
      canRemove: false,
      removeTitle: "Remove from thread",
    });
    expect(actions.map((action) => action.id)).toEqual(
      artifacts.map((artifact) => `${OPEN_ARTIFACT_PREFIX}${artifact.url}`),
    );
  });
});
