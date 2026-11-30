import * as Schema from "effect/Schema";

import { IsoDateTime, TrimmedNonEmptyString } from "./baseSchemas.ts";

const CLAUDE_ARTIFACT_URL_PATTERN = /^https:\/\/claude\.ai\/(?:code\/)?artifact\/[A-Za-z0-9-]+$/;

/** A canonical claude.ai artifact URL: no query string or hash, so it can key a thread's list. */
export const ClaudeArtifactUrl = TrimmedNonEmptyString.check(
  Schema.isMaxLength(256),
  Schema.isPattern(CLAUDE_ARTIFACT_URL_PATTERN),
);
export type ClaudeArtifactUrl = typeof ClaudeArtifactUrl.Type;

/** A claude.ai Artifact an agent published from this thread. `url` is its identity. */
export const ThreadArtifactLink = Schema.Struct({
  url: ClaudeArtifactUrl,
  title: TrimmedNonEmptyString.check(Schema.isMaxLength(256)),
  publishedAt: IsoDateTime,
});
export type ThreadArtifactLink = typeof ThreadArtifactLink.Type;
