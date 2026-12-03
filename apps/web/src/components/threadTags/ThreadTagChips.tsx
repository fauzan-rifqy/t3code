import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts";
import {
  resolveThreadTagColor,
  threadTagPaletteEntry,
} from "@t3tools/client-runtime/state/thread-tag-colors";
import type { CSSProperties } from "react";

import { serverEnvironment } from "~/state/server";

/** Decorative: the row's accessible label names the tags. */
export function ThreadTagChips(props: {
  readonly environmentId: EnvironmentId;
  readonly tags: ReadonlyArray<string>;
  readonly limit: number;
}) {
  const colors = useAtomValue(serverEnvironment.threadTagColorsAtom(props.environmentId));
  if (props.tags.length === 0) return null;
  const shown = props.tags.slice(0, props.limit);
  const more = props.tags.length - shown.length;
  return (
    <span
      aria-hidden
      data-testid="thread-tag-chips"
      className="inline-flex min-w-0 shrink-0 items-center gap-1"
    >
      {shown.map((tag) => {
        const palette = threadTagPaletteEntry(resolveThreadTagColor(tag, colors));
        const style = {
          "--tag-swatch": palette.swatch,
          "--tag-tint": palette.light.tint,
          "--tag-text": palette.light.text,
          "--tag-tint-dark": palette.dark.tint,
          "--tag-text-dark": palette.dark.text,
        } as CSSProperties;
        return (
          <span
            key={tag}
            style={style}
            className="inline-flex h-4 max-w-24 min-w-0 items-center gap-1 rounded-full bg-(--tag-tint) px-1.5 font-medium text-(--tag-text) text-2xs dark:bg-(--tag-tint-dark) dark:text-(--tag-text-dark)"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-(--tag-swatch)" />
            <span className="min-w-0 truncate">{tag}</span>
          </span>
        );
      })}
      {more > 0 ? (
        <span className="inline-flex h-4 items-center rounded-full bg-muted px-1.5 font-medium text-2xs text-muted-foreground tabular-nums">
          +{more}
        </span>
      ) : null}
    </span>
  );
}
