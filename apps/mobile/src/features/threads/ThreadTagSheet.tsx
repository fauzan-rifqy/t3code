import { useAtomValue } from "@effect/atom-react";
import { useNavigation, type StaticScreenProps } from "@react-navigation/native";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
  type AtomCommandResult,
} from "@t3tools/client-runtime/state/runtime";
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
import type {
  EnvironmentId,
  ThreadId,
  ThreadTagColor,
  ThreadTagListEntry,
} from "@t3tools/contracts";
import { msg, T, useGT, useMessages } from "gt-react-native";
import { useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import * as Dialog from "../../components/ui/Dialog";
import { ScreenContent } from "../../components/ui/ScreenContent";
import { SearchField } from "../../components/ui/SearchField";
import { SheetHeader } from "../../components/ui/SheetHeader";
import { cn } from "../../lib/cn";
import { NativeStackScreenOptions } from "../../native/StackHeader";
import { serverEnvironment } from "../../state/server";
import { environmentThreadShells, threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";

const TITLE = msg("Tag thread");
const EMPTY_TAGS: ReadonlyArray<string> = [];

type ThreadTagTarget = { readonly environmentId: EnvironmentId; readonly threadId: ThreadId };

export function ThreadTagSheet({ route }: StaticScreenProps<ThreadTagTarget>) {
  const gt = useGT();
  const m = useMessages();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { environmentId, threadId } = route.params;
  const threadRef = useMemo(
    () => scopeThreadRef(environmentId, threadId),
    [environmentId, threadId],
  );
  const thread = useAtomValue(environmentThreadShells.threadShellAtom(threadRef));
  const list = useAtomValue(serverEnvironment.threadTagListAtom(environmentId));
  const environmentThreads = useAtomValue(
    environmentThreadShells.environmentThreadsAtom(environmentId),
  );
  const canEditList = useAtomValue(serverEnvironment.updateSettings.permissionAtom(environmentId));
  const updateSettings = useAtomCommand(serverEnvironment.updateSettings, { reportFailure: false });
  const setTag = useAtomCommand(threadEnvironment.setTag, { reportFailure: false });
  const close = () => navigation.goBack();

  const reportFailure = (title: string, result: AtomCommandResult<unknown, unknown>) => {
    if (result._tag !== "Failure" || isAtomCommandInterrupted(result)) return;
    Dialog.alert(
      title,
      thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt("An error occurred."),
    );
  };

  const content = (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-4 px-4 pt-2"
      contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
    >
      {thread === null ? (
        <Text className="text-sm text-foreground-muted">
          <T>This thread was deleted.</T>
        </Text>
      ) : (
        <ThreadTagSheetView
          threadTitle={thread.title}
          list={list}
          environmentTags={environmentThreads.flatMap((candidate) => candidate.tags ?? EMPTY_TAGS)}
          threadTags={thread.source.tags ?? EMPTY_TAGS}
          canEditList={canEditList}
          onToggle={(tag, tagged) => {
            void setTag({ environmentId, input: { threadId, tag, tagged } }).then((result) =>
              reportFailure(gt("Could not change the thread's tags"), result),
            );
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
        />
      )}
    </ScrollView>
  );

  if (Platform.OS === "ios") {
    return (
      <View collapsable={false} className="flex-1 bg-sheet">
        <SheetHeader presentation="native" title={m(TITLE)} onClose={close} />
        {content}
      </View>
    );
  }
  return (
    <View collapsable={false} className="flex-1 bg-header">
      <NativeStackScreenOptions options={{ sheetCornerRadius: 28 }} />
      <AppBar sheet title={m(TITLE)} hideBottomBorder onBack={close} />
      <ScreenContent>{content}</ScreenContent>
    </View>
  );
}

export interface ThreadTagSheetViewProps {
  readonly threadTitle: string;
  readonly list: ReadonlyArray<ThreadTagListEntry>;
  readonly environmentTags: Iterable<string>;
  readonly threadTags: ReadonlyArray<string>;
  readonly canEditList: boolean;
  readonly initialColor?: ThreadTagColor;
  readonly onToggle: (tag: string, tagged: boolean) => void;
  readonly onListChange: (list: ReadonlyArray<ThreadTagListEntry>) => Promise<boolean>;
}

export function ThreadTagSheetView(props: ThreadTagSheetViewProps) {
  const gt = useGT();
  const inputRef = useRef<TextInputInstance | null>(null);
  const [query, setQuery] = useState("");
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
    <View className="gap-4">
      <Text className="text-sm text-foreground-muted" numberOfLines={1}>
        {props.threadTitle}
      </Text>
      <View className="flex-row">
        <SearchField
          inputRef={inputRef}
          autoFocus={false}
          accessibilityLabel={gt("Find or create a tag")}
          clearAccessibilityLabel={gt("Clear", { $context: "clear the tag search" })}
          placeholder={gt("Find or create a tag")}
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setError(null);
          }}
        />
      </View>
      {picker.entries.length === 0 && editableDraft === null && notice === null ? (
        <Text className="text-sm text-foreground-muted">
          {query.trim() === "" ? (
            <T>No tags yet. Type a name to create one.</T>
          ) : (
            <T>No matching tags.</T>
          )}
        </Text>
      ) : null}
      {picker.entries.length > 0 ? (
        <View className="gap-1">
          {picker.entries.map((entry) => (
            <View key={entry.tag} className="flex-row items-center gap-2">
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: entry.applied }}
                accessibilityLabel={entry.tag}
                className="min-h-11 flex-1 flex-row items-center gap-3 rounded-xl px-3 active:bg-subtle"
                onPress={() => {
                  setError(null);
                  props.onToggle(entry.tag, !entry.applied);
                }}
              >
                <View
                  className="size-3 rounded-full"
                  style={{ backgroundColor: threadTagPaletteEntry(entry.color).swatch }}
                />
                <Text className="min-w-0 flex-1 text-base text-foreground" numberOfLines={1}>
                  {entry.tag}
                </Text>
                {entry.listed ? null : (
                  <Text className="text-xs text-foreground-muted">
                    <T>Not in list</T>
                  </Text>
                )}
                {entry.applied ? (
                  <SymbolView name="checkmark" size={16} tintColorClassName="accent-foreground" />
                ) : null}
              </Pressable>
              {entry.listed && props.canEditList ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={gt("Remove {tag} from the list", { tag: entry.tag })}
                  disabled={saving}
                  hitSlop={10}
                  className="size-11 items-center justify-center"
                  onPress={() => {
                    setError(null);
                    void changeList({ kind: "unlist", tag: entry.tag, color: entry.color });
                  }}
                >
                  <SymbolView name="xmark" size={14} tintColorClassName="accent-icon-muted" />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {editableDraft ? (
        <View className="gap-3">
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            className="min-h-11 flex-row items-center gap-3 rounded-xl bg-subtle px-3"
            onPress={() => void commitDraft()}
          >
            <SymbolView
              name={editableDraft.kind === "create" ? "plus" : "arrow.uturn.backward"}
              size={14}
              tintColorClassName="accent-icon-muted"
            />
            <View
              className="size-3 rounded-full"
              style={{ backgroundColor: threadTagPaletteEntry(pendingColor).swatch }}
            />
            <Text className="min-w-0 flex-1 text-base text-foreground" numberOfLines={1}>
              {editableDraft.kind === "create"
                ? gt("Create “{tag}”", { tag: editableDraft.tag })
                : gt("Add “{tag}” back", { tag: editableDraft.tag })}
            </Text>
          </Pressable>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={gt("Tag colour")}
            className="gap-2"
          >
            {THREAD_TAG_SHADES.map((shade) => (
              <View key={shade} className="flex-row gap-2">
                {THREAD_TAG_HUES.map((hue) => {
                  const color = `${hue}-${shade}` as ThreadTagColor;
                  const selected = color === pendingColor;
                  const palette = threadTagPaletteEntry(color);
                  return (
                    <Pressable
                      key={color}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={colorLabel(color)}
                      className="aspect-square flex-1 items-center justify-center rounded-full"
                      style={{ backgroundColor: palette.swatch }}
                      onPress={() => setPickedColor(color)}
                    >
                      {selected ? (
                        <SymbolView name="checkmark" size={14} tintColor={palette.onSwatch} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {notice || error ? (
        <Text
          accessibilityRole={error ? "alert" : undefined}
          className={cn("text-sm", error ? "text-danger-foreground" : "text-foreground-muted")}
        >
          {error ?? notice}
        </Text>
      ) : null}
    </View>
  );
}
