import {
  type EnvironmentId,
  MAX_THREAD_TAG_LIST_ENTRIES,
  ThreadTag,
  type ThreadTagColor,
  type ThreadTagListEntry,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import { Atom } from "effect/reactivity";

import { resolveThreadTagColor, THREAD_TAG_COLORS } from "./threadTagColors.ts";

export const MAX_THREAD_TAG_LENGTH = 64;
const isThreadTag = Schema.is(ThreadTag);

/** Every recorded colour, listed or not: a tag that left the list keeps its colour on threads. */
export function recordedThreadTagColors(
  list: ReadonlyArray<ThreadTagListEntry>,
): ReadonlyMap<string, ThreadTagColor> {
  const colors = new Map<string, ThreadTagColor>();
  for (const entry of list) if (!colors.has(entry.tag)) colors.set(entry.tag, entry.color);
  return colors;
}

export interface ThreadTagPickerEntry {
  readonly tag: string;
  readonly color: ThreadTagColor;
  /** The thread carries this tag. */
  readonly applied: boolean;
  /** False for a tag shown only because this thread still carries it after it left the list. */
  readonly listed: boolean;
}

export type ThreadTagPickerDraft =
  | { readonly kind: "create"; readonly tag: string }
  | { readonly kind: "restore"; readonly tag: string; readonly color: ThreadTagColor }
  | { readonly kind: "too-long" };

export interface ThreadTagPicker {
  readonly entries: ReadonlyArray<ThreadTagPickerEntry>;
  readonly draft: ThreadTagPickerDraft | null;
}

/**
 * Listed tags, then tags found on threads that the list never recorded, then this thread's
 * own tags that left the list, so they can still be taken off. Matching ignores case.
 */
export function buildThreadTagPicker(input: {
  readonly list: ReadonlyArray<ThreadTagListEntry>;
  readonly environmentTags: Iterable<string>;
  readonly threadTags: ReadonlyArray<string>;
  readonly query: string;
}): ThreadTagPicker {
  const recorded = recordedThreadTagColors(input.list);
  const applied = new Set(input.threadTags);
  const seen = new Set<string>();
  const visible: ThreadTagPickerEntry[] = [];
  const add = (tag: string, listed: boolean) => {
    if (seen.has(tag)) return;
    seen.add(tag);
    visible.push({
      tag,
      color: resolveThreadTagColor(tag, recorded),
      applied: applied.has(tag),
      listed,
    });
  };
  for (const entry of input.list) if (entry.listed) add(entry.tag, true);
  for (const tag of input.environmentTags) if (!recorded.has(tag)) add(tag, true);
  for (const tag of input.threadTags) add(tag, !recorded.has(tag));

  const query = input.query.trim();
  if (query === "") return { entries: visible, draft: null };
  const needle = query.toLowerCase();
  const matches = visible.filter((entry) => entry.tag.toLowerCase().includes(needle));
  const exact = matches.find((entry) => entry.tag.toLowerCase() === needle);
  const entries = exact ? [exact, ...matches.filter((entry) => entry !== exact)] : matches;
  if (exact?.listed) return { entries, draft: null };

  const removed = input.list.find((entry) => !entry.listed && entry.tag.toLowerCase() === needle);
  if (removed)
    return { entries, draft: { kind: "restore", tag: removed.tag, color: removed.color } };
  if (exact) return { entries, draft: null };
  if (query.length > MAX_THREAD_TAG_LENGTH) return { entries, draft: { kind: "too-long" } };
  return { entries, draft: isThreadTag(query) ? { kind: "create", tag: query } : null };
}

export type ThreadTagListChange =
  /** Create, bring back or recolour a tag, and show it in the list. */
  | { readonly kind: "list"; readonly tag: string; readonly color: ThreadTagColor }
  /** Hide a tag from the list. `color` records the colour an unrecorded tag shows today. */
  | { readonly kind: "unlist"; readonly tag: string; readonly color: ThreadTagColor };

export type ThreadTagListResult =
  | { readonly _tag: "Updated"; readonly list: ReadonlyArray<ThreadTagListEntry> }
  | { readonly _tag: "Full" };

export function nextThreadTagList(
  list: ReadonlyArray<ThreadTagListEntry>,
  change: ThreadTagListChange,
): ThreadTagListResult {
  const listed = change.kind === "list";
  const index = list.findIndex((entry) => entry.tag === change.tag);
  const next =
    index === -1
      ? [...list, { tag: change.tag, color: change.color, listed }]
      : list.map((entry, candidate) =>
          candidate === index
            ? { ...entry, color: listed ? change.color : entry.color, listed }
            : entry,
        );
  // Make room by forgetting the oldest unlisted tags; their threads fall back to derived colours.
  while (next.length > MAX_THREAD_TAG_LIST_ENTRIES) {
    const oldest = next.findIndex((entry) => !entry.listed && entry.tag !== change.tag);
    if (oldest === -1) return { _tag: "Full" };
    next.splice(oldest, 1);
  }
  return { _tag: "Updated", list: next };
}

/** A colour no listed tag uses, or any colour once all 21 are taken. */
export function randomUnusedThreadTagColor(
  list: ReadonlyArray<ThreadTagListEntry>,
  random: () => number = Math.random,
): ThreadTagColor {
  const used = new Set(list.filter((entry) => entry.listed).map((entry) => entry.color));
  const unused = THREAD_TAG_COLORS.filter((color) => !used.has(color));
  const candidates = unused.length > 0 ? unused : THREAD_TAG_COLORS;
  return candidates[Math.floor(random() * candidates.length)]!;
}

const EMPTY_THREAD_TAG_LIST: ReadonlyArray<ThreadTagListEntry> = [];

function sameThreadTagList(
  a: ReadonlyArray<ThreadTagListEntry>,
  b: ReadonlyArray<ThreadTagListEntry>,
): boolean {
  return (
    a === b ||
    (a.length === b.length &&
      a.every(
        (entry, index) =>
          entry.tag === b[index]!.tag &&
          entry.color === b[index]!.color &&
          entry.listed === b[index]!.listed,
      ))
  );
}

export function createThreadTagAtoms(
  settingsValueAtom: (
    environmentId: EnvironmentId,
  ) => Atom.Atom<{ readonly threadTagList: ReadonlyArray<ThreadTagListEntry> } | null>,
) {
  const threadTagListAtom = Atom.family((environmentId: EnvironmentId) =>
    Atom.make(
      (get): ReadonlyArray<ThreadTagListEntry> =>
        get(settingsValueAtom(environmentId))?.threadTagList ?? EMPTY_THREAD_TAG_LIST,
    ).pipe(
      // Every settings push decodes a new array; keep an equal list stable so rows don't re-render.
      Atom.withEquality(sameThreadTagList),
      Atom.withLabel(`environment-data:server:thread-tag-list:${environmentId}`),
    ),
  );
  const threadTagColorsAtom = Atom.family((environmentId: EnvironmentId) =>
    Atom.make((get) => recordedThreadTagColors(get(threadTagListAtom(environmentId)))).pipe(
      Atom.withLabel(`environment-data:server:thread-tag-colors:${environmentId}`),
    ),
  );
  return { threadTagListAtom, threadTagColorsAtom };
}
