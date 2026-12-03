import { useAtomValue } from "@effect/atom-react";
import type { ScopedThreadRef, ThreadTagColor, ThreadTagListEntry } from "@t3tools/contracts";
import {
  THREAD_TAG_HUES,
  THREAD_TAG_SHADES,
  threadTagPaletteEntry,
} from "@t3tools/client-runtime/state/thread-tag-colors";
import {
  buildThreadTagPicker,
  MAX_THREAD_TAG_LENGTH,
  nextThreadTagList,
  randomUnusedThreadTagColor,
  type ThreadTagListChange,
} from "@t3tools/client-runtime/state/thread-tag-list";
import { T, useGT } from "gt-react";
import { CheckIcon, PlusIcon, Undo2Icon, XIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { create } from "zustand";

import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
  type AtomCommandResult,
} from "@t3tools/client-runtime/state/runtime";
import { useThreadShell } from "~/state/entities";
import { serverEnvironment } from "~/state/server";
import { environmentThreadShells, threadEnvironment } from "~/state/threads";
import { useAtomCommand } from "~/state/use-atom-command";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";
import { cn } from "~/lib/utils";
import { m } from "~/i18n/messages";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { toastManager } from "../ui/toast";

const useRequest = create<{ threadRef: ScopedThreadRef | null }>(() => ({ threadRef: null }));

export function requestThreadTagPicker(threadRef: ScopedThreadRef): void {
  useRequest.setState({ threadRef });
}

function closeThreadTagPicker() {
  useRequest.setState({ threadRef: null });
}

export function ThreadTagPickerHost() {
  const threadRef = useRequest((state) => state.threadRef);
  return threadRef ? (
    <ThreadTagPickerDialog
      key={`${threadRef.environmentId}:${threadRef.threadId}`}
      threadRef={threadRef}
    />
  ) : null;
}

const EMPTY_TAGS: ReadonlyArray<string> = [];

function ThreadTagPickerDialog(props: { readonly threadRef: ScopedThreadRef }) {
  const gt = useGT();
  const { environmentId } = props.threadRef;
  const thread = useThreadShell(props.threadRef);
  const list = useAtomValue(serverEnvironment.threadTagListAtom(environmentId));
  const environmentThreads = useAtomValue(
    environmentThreadShells.environmentThreadsAtom(environmentId),
  );
  const canEditList = useAtomValue(serverEnvironment.updateSettings.permissionAtom(environmentId));
  const updateSettings = useAtomCommand(serverEnvironment.updateSettings, { reportFailure: false });
  const setTag = useOrchestrationCommand(threadEnvironment.setTag, { reportFailure: false });
  if (thread === null) return null;

  const reportFailure = (title: string, result: AtomCommandResult<unknown, unknown>) => {
    if (result._tag !== "Failure" || isAtomCommandInterrupted(result)) return;
    toastManager.add({
      type: "error",
      title,
      description:
        thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt("An error occurred."),
    });
  };

  return (
    <ThreadTagPickerView
      threadTitle={thread.title}
      list={list}
      environmentTags={environmentThreads.flatMap((candidate) => candidate.tags ?? EMPTY_TAGS)}
      threadTags={thread.source.tags ?? EMPTY_TAGS}
      canEditList={canEditList}
      onToggle={(tag, tagged) => {
        void setTag({
          environmentId,
          input: { threadId: props.threadRef.threadId, tag, tagged },
        }).then((result) => {
          reportFailure(gt("Could not change the thread's tags"), result);
        });
      }}
      onListChange={async (next) => {
        const result = await updateSettings({
          environmentId,
          input: { patch: { threadTagList: next } },
        });
        if (result._tag === "Success") return true;
        reportFailure(gt("Could not change the tag list"), result);
        return false;
      }}
      onClose={closeThreadTagPicker}
    />
  );
}

type Row = { readonly kind: "entry"; readonly tag: string } | { readonly kind: "draft" };

export interface ThreadTagPickerViewProps {
  readonly threadTitle: string;
  readonly list: ReadonlyArray<ThreadTagListEntry>;
  readonly environmentTags: Iterable<string>;
  readonly threadTags: ReadonlyArray<string>;
  /** Creating, removing and bringing back tags writes the environment's settings. */
  readonly canEditList: boolean;
  /** The colour a new tag starts with; tests pass a fixed one. */
  readonly initialColor?: ThreadTagColor;
  readonly onToggle: (tag: string, tagged: boolean) => void;
  /** Resolves false when the list could not be saved. */
  readonly onListChange: (list: ReadonlyArray<ThreadTagListEntry>) => Promise<boolean>;
  readonly onClose: () => void;
}

export function ThreadTagPickerView(props: ThreadTagPickerViewProps) {
  const gt = useGT();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [randomColor, setRandomColor] = useState(
    () => props.initialColor ?? randomUnusedThreadTagColor(props.list),
  );
  const [pickedColor, setPickedColor] = useState<ThreadTagColor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const picker = buildThreadTagPicker({
    list: props.list,
    environmentTags: props.environmentTags,
    threadTags: props.threadTags,
    query,
  });
  const draft = picker.draft;
  const editableDraft =
    draft !== null && draft.kind !== "too-long" && props.canEditList ? draft : null;
  const pendingColor =
    pickedColor ?? (editableDraft?.kind === "restore" ? editableDraft.color : randomColor);
  const rows: ReadonlyArray<Row> = [
    ...picker.entries.map((entry) => ({ kind: "entry" as const, tag: entry.tag })),
    ...(editableDraft ? [{ kind: "draft" as const }] : []),
  ];
  const highlighted = Math.min(highlight, Math.max(rows.length - 1, 0));

  const changeList = async (change: ThreadTagListChange): Promise<boolean> => {
    const result = nextThreadTagList(props.list, change);
    if (result._tag === "Full") {
      setError(gt("The tag list is full. Remove a tag from the list first."));
      return false;
    }
    setSaving(true);
    const saved = await props.onListChange(result.list);
    setSaving(false);
    if (saved) setRandomColor(randomUnusedThreadTagColor(result.list));
    return saved;
  };

  const commitDraft = async () => {
    if (!editableDraft || saving) return;
    const saved = await changeList({ kind: "list", tag: editableDraft.tag, color: pendingColor });
    if (!saved) return;
    if (!props.threadTags.includes(editableDraft.tag)) props.onToggle(editableDraft.tag, true);
    setQuery("");
    setPickedColor(null);
    setHighlight(0);
    inputRef.current?.focus();
  };

  const toggle = (tag: string) => {
    setError(null);
    props.onToggle(tag, !props.threadTags.includes(tag));
  };

  const activate = (row: Row | undefined) => {
    if (!row) return;
    if (row.kind === "draft") void commitDraft();
    else toggle(row.tag);
  };

  const hueLabels: Record<(typeof THREAD_TAG_HUES)[number], string> = {
    red: gt("Red", { $context: "tag colour" }),
    orange: gt("Orange", { $context: "tag colour" }),
    yellow: gt("Yellow", { $context: "tag colour" }),
    green: gt("Green", { $context: "tag colour" }),
    teal: gt("Teal", { $context: "tag colour" }),
    blue: gt("Blue", { $context: "tag colour" }),
    purple: gt("Purple", { $context: "tag colour" }),
  };
  const shadeLabels: Record<(typeof THREAD_TAG_SHADES)[number], string> = {
    light: gt("light", { $context: "tag colour shade" }),
    mid: gt("mid", { $context: "tag colour shade" }),
    deep: gt("deep", { $context: "tag colour shade" }),
  };
  const colorLabel = (color: ThreadTagColor) => {
    const entry = threadTagPaletteEntry(color);
    return gt("{hue}, {shade}", { hue: hueLabels[entry.hue], shade: shadeLabels[entry.shade] });
  };

  const notice =
    draft?.kind === "too-long"
      ? gt("Tag names can be up to {count} characters.", { count: MAX_THREAD_TAG_LENGTH })
      : draft !== null && !props.canEditList
        ? gt("Changing the tag list needs permission to change this machine's settings.")
        : null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DialogPopup className="sm:max-w-sm" initialFocus={inputRef}>
        <DialogHeader>
          <DialogTitle>
            <T>Tag thread</T>
          </DialogTitle>
          <DialogDescription>
            <span className="block truncate">{props.threadTitle}</span>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="flex flex-col gap-3">
            <Input
              ref={inputRef}
              aria-label={gt("Find or create a tag")}
              aria-describedby={notice || error ? `${id}-notice` : undefined}
              placeholder={gt("Find or create a tag")}
              value={query}
              onChange={(event) => {
                setQuery(event.currentTarget.value);
                setHighlight(0);
                setError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setHighlight(Math.min(highlighted + 1, rows.length - 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setHighlight(Math.max(highlighted - 1, 0));
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  activate(rows[highlighted]);
                }
              }}
            />
            {rows.length === 0 && notice === null ? (
              <p className="px-1 text-sm text-muted-foreground">
                {query.trim() === "" ? (
                  <T>No tags yet. Type a name to create one.</T>
                ) : (
                  <T>No matching tags.</T>
                )}
              </p>
            ) : null}
            {picker.entries.length > 0 ? (
              <ul className="-mx-1 flex max-h-64 flex-col overflow-y-auto" aria-label={gt("Tags")}>
                {picker.entries.map((entry, index) => {
                  const palette = threadTagPaletteEntry(entry.color);
                  return (
                    <li
                      key={entry.tag}
                      data-highlighted={index === highlighted || undefined}
                      className="group flex items-center gap-1 rounded-md data-highlighted:bg-accent"
                      onMouseMove={() => setHighlight(index)}
                    >
                      <button
                        type="button"
                        aria-pressed={entry.applied}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        onClick={() => toggle(entry.tag)}
                      >
                        <span
                          aria-hidden
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: palette.swatch }}
                        />
                        <span className="min-w-0 truncate">{entry.tag}</span>
                        {entry.listed ? null : (
                          <span className="shrink-0 text-xs text-muted-foreground">
                            <T>Not in list</T>
                          </span>
                        )}
                        {entry.applied ? (
                          <CheckIcon aria-hidden className="ms-auto size-4 shrink-0 text-primary" />
                        ) : null}
                      </button>
                      {entry.listed && props.canEditList ? (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={gt("Remove {tag} from the list", { tag: entry.tag })}
                          disabled={saving}
                          onClick={() => {
                            setError(null);
                            void changeList({ kind: "unlist", tag: entry.tag, color: entry.color });
                          }}
                        >
                          <XIcon />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {editableDraft ? (
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  data-highlighted={highlighted === rows.length - 1 || undefined}
                  disabled={saving}
                  className="-mx-1 flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-highlighted:bg-accent"
                  onMouseMove={() => setHighlight(rows.length - 1)}
                  onClick={() => void commitDraft()}
                >
                  {editableDraft.kind === "create" ? (
                    <PlusIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <Undo2Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: threadTagPaletteEntry(pendingColor).swatch }}
                  />
                  <span className="min-w-0 truncate">
                    {editableDraft.kind === "create"
                      ? gt("Create “{tag}”", { tag: editableDraft.tag })
                      : gt("Add “{tag}” back", { tag: editableDraft.tag })}
                  </span>
                </button>
                <div
                  role="radiogroup"
                  aria-label={gt("Tag colour")}
                  className="grid grid-cols-7 gap-1.5"
                >
                  {THREAD_TAG_SHADES.flatMap((shade) =>
                    THREAD_TAG_HUES.map((hue) => {
                      const color = `${hue}-${shade}` as ThreadTagColor;
                      const selected = color === pendingColor;
                      const palette = threadTagPaletteEntry(color);
                      return (
                        <button
                          key={color}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={colorLabel(color)}
                          className="flex aspect-square w-full cursor-pointer items-center justify-center rounded-full outline-none ring-1 ring-foreground/10 ring-inset focus-visible:ring-2 focus-visible:ring-ring"
                          style={{ backgroundColor: palette.swatch }}
                          onClick={() => setPickedColor(color)}
                        >
                          {selected ? (
                            <CheckIcon
                              aria-hidden
                              className="size-3.5"
                              style={{ color: palette.onSwatch }}
                            />
                          ) : null}
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>
            ) : null}
            {notice || error ? (
              <p
                id={`${id}-notice`}
                role={error ? "alert" : undefined}
                className={cn("px-1 text-sm", error ? "text-destructive" : "text-muted-foreground")}
              >
                {error ?? notice}
              </p>
            ) : null}
          </div>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
