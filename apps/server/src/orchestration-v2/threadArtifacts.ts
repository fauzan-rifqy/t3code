import type { ClaudeArtifactUrl, OrchestrationV2TurnItem } from "@t3tools/contracts";

export type ArtifactToolEffect =
  | { readonly kind: "publish"; readonly url: ClaudeArtifactUrl; readonly title: string }
  | { readonly kind: "delete"; readonly url: ClaudeArtifactUrl };

const ARTIFACT_URL = /https:\/\/claude\.ai\/(?:code\/)?artifact\/[A-Za-z0-9-]+/g;

/** Drops a query string or hash; returns undefined for anything that is not an artifact page. */
export function canonicalArtifactUrl(value: unknown): ClaudeArtifactUrl | undefined {
  if (typeof value !== "string") return undefined;
  const match = value.trim().match(/^https:\/\/claude\.ai\/(?:code\/)?artifact\/[A-Za-z0-9-]+/);
  if (match === null) return undefined;
  const rest = value.trim().slice(match[0].length);
  return rest === "" || rest.startsWith("?") || rest.startsWith("#") ? match[0] : undefined;
}

const stringField = (input: unknown, key: string): string | undefined => {
  if (typeof input !== "object" || input === null) return undefined;
  const value = Reflect.get(input, key);
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
};

const outputText = (output: unknown): string => {
  if (output === undefined) return "";
  if (typeof output === "string") return output;
  try {
    return JSON.stringify(output) ?? "";
  } catch {
    return "";
  }
};

const fileStem = (path: string): string | undefined => {
  const base = path.split(/[\\/]/).pop() ?? "";
  const stem = base.includes(".") ? base.slice(0, base.lastIndexOf(".")) : base;
  return stem.trim().length > 0 ? stem.trim() : undefined;
};

/**
 * What a finished Claude Code `Artifact` call did to the thread's artifact list, or null when it
 * changes nothing: another tool, an unfinished or failed call, an action that only reads, or an
 * asset upload, whose URL names a file inside an artifact rather than a page.
 */
export function artifactToolEffect(item: OrchestrationV2TurnItem): ArtifactToolEffect | null {
  if (item.type !== "dynamic_tool" || item.toolName !== "Artifact") return null;
  if (item.status !== "completed") return null;
  const action = stringField(item.input, "action") ?? "publish";
  if (action === "delete") {
    // Deleting a single uploaded asset names it with `path`; the page itself survives.
    if (stringField(item.input, "path") !== undefined) return null;
    const url = canonicalArtifactUrl(stringField(item.input, "url"));
    return url === undefined ? null : { kind: "delete", url };
  }
  if (action !== "publish") return null;
  const asset =
    typeof item.input === "object" && item.input !== null && Reflect.get(item.input, "asset");
  if (asset === true) return null;
  const typeUrl = canonicalArtifactUrl(stringField(item.input, "type_url"));
  const url =
    canonicalArtifactUrl(stringField(item.input, "url")) ??
    [...outputText(item.output).matchAll(ARTIFACT_URL)]
      .map((match) => match[0])
      .find((candidate) => candidate !== typeUrl);
  if (url === undefined) return null;
  const filePath = stringField(item.input, "file_path");
  // The publish result names the artifact even when the call only sends files, as an update does.
  const title =
    stringField(item.input, "title") ??
    stringField(item.output, "title") ??
    (filePath === undefined ? undefined : fileStem(filePath)) ??
    url;
  return { kind: "publish", url, title };
}
