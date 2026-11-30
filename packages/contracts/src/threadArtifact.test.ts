import * as Schema from "effect/Schema";
import { describe, expect, it } from "vite-plus/test";

import { ThreadArtifactLink } from "./threadArtifact.ts";

const isLink = Schema.is(ThreadArtifactLink);
const publishedAt = "2026-11-26T10:00:00.000Z";

describe("ThreadArtifactLink", () => {
  it("accepts canonical claude.ai artifact URLs", () => {
    for (const url of [
      "https://claude.ai/artifact/abc-123",
      "https://claude.ai/code/artifact/0f8e2c1a-3b4d-4e5f-8a9b-0c1d2e3f4a5b",
    ]) {
      expect(isLink({ url, title: "Dashboard", publishedAt })).toBe(true);
    }
  });

  it("rejects non-canonical or foreign URLs and empty titles", () => {
    for (const url of [
      "",
      "https://claude.ai/artifact/abc?x=1",
      "https://claude.ai/artifact/abc#top",
      "http://claude.ai/artifact/abc",
      "https://evil.example/claude.ai/artifact/abc",
      "https://claude.ai/chat/abc",
    ]) {
      expect(isLink({ url, title: "Dashboard", publishedAt })).toBe(false);
    }
    expect(isLink({ url: "https://claude.ai/artifact/abc", title: "  ", publishedAt })).toBe(false);
  });
});
