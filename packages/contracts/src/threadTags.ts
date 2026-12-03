import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";

/** Tags match by exact spelling and case after trimming. */
export const ThreadTag = TrimmedNonEmptyString.check(
  Schema.isMaxLength(64),
  Schema.makeFilter((value) =>
    /[\p{Cc}]/u.test(value) ? "A thread tag must be a single line of text." : true,
  ),
);
export type ThreadTag = typeof ThreadTag.Type;

/** Tags read back from storage or a peer. Lenient so a later tag rule never fails a whole thread. */
export const StoredThreadTags = Schema.Array(Schema.String).pipe(
  Schema.catchDecoding(() => Effect.succeedSome([])),
);

/** Seven hues in three shades. Clients map each id to theme-aware colours. */
export const ThreadTagColor = Schema.Literals([
  "red-light",
  "red-mid",
  "red-deep",
  "orange-light",
  "orange-mid",
  "orange-deep",
  "yellow-light",
  "yellow-mid",
  "yellow-deep",
  "green-light",
  "green-mid",
  "green-deep",
  "teal-light",
  "teal-mid",
  "teal-deep",
  "blue-light",
  "blue-mid",
  "blue-deep",
  "purple-light",
  "purple-mid",
  "purple-deep",
]);
export type ThreadTagColor = typeof ThreadTagColor.Type;

export const MAX_THREAD_TAG_LIST_ENTRIES = 100;

/** `listed: false` keeps a tag's colour for threads that still carry it after it leaves the picker's list. */
export const ThreadTagListEntry = Schema.Struct({
  tag: ThreadTag,
  color: ThreadTagColor,
  listed: Schema.Boolean,
});
export type ThreadTagListEntry = typeof ThreadTagListEntry.Type;

export const ThreadTagList = Schema.Array(ThreadTagListEntry).check(
  Schema.isMaxLength(MAX_THREAD_TAG_LIST_ENTRIES),
);
export type ThreadTagList = typeof ThreadTagList.Type;
