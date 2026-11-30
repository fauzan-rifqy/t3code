import {
  ThreadId,
  TurnItemId,
  type OrchestrationV2TurnItem,
  type OrchestrationV2TurnItemStatus,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import { artifactToolEffect, canonicalArtifactUrl } from "./threadArtifacts.ts";

const at = DateTime.makeUnsafe("2026-11-26T10:00:00.000Z");
const url = "https://claude.ai/code/artifact/0f8e2c1a-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

// Shaped like a Claude Code `Artifact` tool result as the Claude adapter records it.
const publishOutput = [
  {
    type: "text",
    text: `Published to ${url}\nThis session now watches the artifact for comments.`,
  },
];

function toolItem(input: {
  readonly toolName?: string;
  readonly status?: OrchestrationV2TurnItemStatus;
  readonly toolInput: unknown;
  readonly output?: unknown;
}): OrchestrationV2TurnItem {
  return {
    id: TurnItemId.make("item-artifact"),
    threadId: ThreadId.make("thread-artifact"),
    runId: null,
    nodeId: null,
    providerThreadId: null,
    providerTurnId: null,
    nativeItemRef: null,
    parentItemId: null,
    ordinal: 1,
    type: "dynamic_tool",
    status: input.status ?? "completed",
    title: null,
    startedAt: at,
    completedAt: at,
    updatedAt: at,
    toolName: input.toolName ?? "Artifact",
    input: input.toolInput,
    ...(input.output === undefined ? {} : { output: input.output }),
  };
}

describe("artifactToolEffect", () => {
  it("records a publish with its title", () => {
    expect(
      artifactToolEffect(
        toolItem({
          toolInput: { file_path: "/tmp/report.html", title: "Error rate dashboard" },
          output: publishOutput,
        }),
      ),
    ).toEqual({ kind: "publish", url, title: "Error rate dashboard" });
  });

  it("titles a publish from its file name, then its URL", () => {
    expect(
      artifactToolEffect(
        toolItem({
          toolInput: { action: "publish", file_path: "/tmp/scratch/release-notes.html" },
          output: publishOutput,
        }),
      ),
    ).toEqual({ kind: "publish", url, title: "release-notes" });
    expect(artifactToolEffect(toolItem({ toolInput: {}, output: publishOutput }))).toEqual({
      kind: "publish",
      url,
      title: url,
    });
  });

  it("keys a republish on the URL it updates", () => {
    const effect = artifactToolEffect(
      toolItem({
        toolInput: { file_path: "/tmp/report.html", url: `${url}?tab=1` },
        output: [{ type: "text", text: `Updated ${url}` }],
      }),
    );
    expect(effect).toEqual({ kind: "publish", url, title: "report" });
  });

  it("keeps the artifact's own title when an update only sends files", () => {
    // Recorded from a Claude Code session updating a design canvas.
    expect(
      artifactToolEffect(
        toolItem({
          toolInput: {
            url,
            root: "/tmp/scratch/hero",
            file_path: "/tmp/scratch/hero/project/canvas.json",
            files: { "project/canvas.json": "project/canvas.json" },
          },
          output: { url, title: "Hero page inspiration", updated: true, owned: true },
        }),
      ),
    ).toEqual({ kind: "publish", url, title: "Hero page inspiration" });
  });

  it("skips the type a new artifact is created from", () => {
    const typeUrl = "https://claude.ai/artifact/slides-type";
    expect(
      artifactToolEffect(
        toolItem({
          toolInput: { type_url: typeUrl, title: "Q3 review" },
          output: { text: `Created from ${typeUrl}: ${url}` },
        }),
      ),
    ).toEqual({ kind: "publish", url, title: "Q3 review" });
  });

  it("records a page delete but not an asset delete", () => {
    expect(
      artifactToolEffect(toolItem({ toolInput: { action: "delete", url }, output: "Deleted." })),
    ).toEqual({ kind: "delete", url });
    expect(
      artifactToolEffect(
        toolItem({ toolInput: { action: "delete", url, path: "a".repeat(32) }, output: "" }),
      ),
    ).toBeNull();
  });

  it("ignores reads, asset uploads, unfinished or failed calls, and other tools", () => {
    for (const action of ["read", "list", "open", "pin", "unpin", "quickstart"]) {
      expect(
        artifactToolEffect(toolItem({ toolInput: { action, url }, output: publishOutput })),
      ).toBeNull();
    }
    expect(
      artifactToolEffect(
        toolItem({
          toolInput: { url, asset: true, file_path: "/tmp/a.png" },
          output: publishOutput,
        }),
      ),
    ).toBeNull();
    for (const status of ["running", "failed", "cancelled", "interrupted"] as const) {
      expect(
        artifactToolEffect(toolItem({ status, toolInput: {}, output: publishOutput })),
      ).toBeNull();
    }
    expect(
      artifactToolEffect(toolItem({ toolName: "Bash", toolInput: {}, output: publishOutput })),
    ).toBeNull();
    expect(artifactToolEffect(toolItem({ toolInput: {}, output: "No link here" }))).toBeNull();
  });
});

describe("canonicalArtifactUrl", () => {
  it("drops a query or hash and rejects other pages", () => {
    expect(canonicalArtifactUrl(`${url}#top`)).toBe(url);
    expect(canonicalArtifactUrl(`${url}/edit`)).toBeUndefined();
    expect(canonicalArtifactUrl("https://claude.ai/chat/abc")).toBeUndefined();
    expect(canonicalArtifactUrl(42)).toBeUndefined();
  });
});
