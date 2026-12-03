import { EnvironmentId, type ThreadTagListEntry } from "@t3tools/contracts";
import { act, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

type PressableProps = {
  readonly children?: ReactNode;
  readonly accessibilityLabel?: string;
  readonly accessibilityRole?: string;
  readonly accessibilityState?: { readonly checked?: boolean };
  readonly disabled?: boolean;
  readonly onPress?: () => void;
};

vi.mock("react-native", () => {
  const Container = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    Platform: { OS: "android" },
    Pressable: (props: PressableProps) => (
      <button
        type="button"
        role={props.accessibilityRole === "checkbox" ? "checkbox" : undefined}
        aria-checked={props.accessibilityState?.checked}
        aria-label={props.accessibilityLabel}
        disabled={props.disabled}
        onClick={props.onPress}
      >
        {props.children}
      </button>
    ),
    ScrollView: Container,
    View: Container,
  };
});
vi.mock("gt-react-native", () => ({
  msg: (text: string) => text,
  T: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useGT: () => (text: string, values?: Record<string, unknown>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => String(values?.[key] ?? "")),
  useMessages: () => (text: string) => text,
}));
vi.mock("@effect/atom-react", () => ({
  useAtomValue: () => new Map([["Review", "teal-deep"]]),
}));
vi.mock("@react-navigation/native", () => ({ useNavigation: () => ({ goBack() {} }) }));
vi.mock("@t3tools/client-runtime/errors", () => ({ thrownErrorMessage: () => null }));
vi.mock("@t3tools/client-runtime/environment", () => ({ scopeThreadRef: () => null }));
vi.mock("@t3tools/client-runtime/state/runtime", () => ({
  isAtomCommandInterrupted: () => false,
  squashAtomCommandFailure: () => null,
}));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock("../../components/ui/AppText", () => ({
  AppText: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));
vi.mock("../../components/ui/AppSymbol", () => ({ SymbolView: () => null }));
vi.mock("../../components/ui/AppBar", () => ({ AppBar: () => null }));
vi.mock("../../components/ui/Dialog", () => ({ alert: vi.fn() }));
vi.mock("../../components/ui/ScreenContent", () => ({
  ScreenContent: ({ children }: { children?: ReactNode }) => children,
}));
vi.mock("../../components/ui/SheetHeader", () => ({ SheetHeader: () => null }));
vi.mock("../../components/ui/SearchField", () => ({
  SearchField: (props: {
    accessibilityLabel: string;
    value: string;
    onChangeText: (value: string) => void;
  }) => (
    <input
      aria-label={props.accessibilityLabel}
      value={props.value}
      onChange={(event) => props.onChangeText(event.currentTarget.value)}
    />
  ),
}));
vi.mock("../../native/StackHeader", () => ({ NativeStackScreenOptions: () => null }));
vi.mock("../../state/server", () => ({ serverEnvironment: { threadTagColorsAtom: () => null } }));
vi.mock("../../state/threads", () => ({ environmentThreadShells: {}, threadEnvironment: {} }));
vi.mock("../../state/use-atom-command", () => ({ useAtomCommand: () => vi.fn() }));
vi.mock("../settings/appearance/AppearancePreferencesProvider", () => ({
  useAppearancePreferences: () => ({ themeAppearance: "dark" }),
}));

import { ThreadTagChips } from "./ThreadTagChips";
import { ThreadTagSheetView } from "./ThreadTagSheet";

const review: ThreadTagListEntry = { tag: "Review", color: "blue-mid", listed: true };
const blocker: ThreadTagListEntry = { tag: "Release blocker", color: "red-mid", listed: true };

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const toggle = vi.fn<(tag: string, tagged: boolean) => void>();
const listChange = vi.fn<(list: ReadonlyArray<ThreadTagListEntry>) => void>();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  toggle.mockClear();
  listChange.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function Harness() {
  const [list, setList] = useState<ReadonlyArray<ThreadTagListEntry>>([review, blocker]);
  const [threadTags, setThreadTags] = useState<ReadonlyArray<string>>(["Review"]);
  return (
    <ThreadTagSheetView
      threadTitle="Port call webhook retries"
      list={list}
      environmentTags={[]}
      threadTags={threadTags}
      canEditList
      initialColor="teal-mid"
      onToggle={(tag, tagged) => {
        toggle(tag, tagged);
        setThreadTags((current) =>
          tagged ? [...current, tag] : current.filter((candidate) => candidate !== tag),
        );
      }}
      onListChange={async (next) => {
        listChange(next);
        setList(next);
        return true;
      }}
    />
  );
}

const byLabel = (label: string) => container.querySelector<HTMLElement>(`[aria-label="${label}"]`);
const byText = (text: string) =>
  [...container.querySelectorAll("button")].find((button) => button.textContent?.includes(text));

function type(value: string) {
  const input = byLabel("Find or create a tag") as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

it("adds a tag and shows which tags the thread carries", () => {
  act(() => root.render(<Harness />));
  expect(byLabel("Review")?.getAttribute("aria-checked")).toBe("true");
  act(() => byLabel("Release blocker")!.click());
  expect(toggle).toHaveBeenCalledWith("Release blocker", true);
  expect(byLabel("Release blocker")?.getAttribute("aria-checked")).toBe("true");
});

it("creates a tag with the preselected colour", async () => {
  act(() => root.render(<Harness />));
  type("Needs design");
  expect(byLabel("Teal, mid")?.getAttribute("aria-checked")).toBe("true");
  await act(async () => byText("Create “Needs design”")!.click());
  expect(listChange).toHaveBeenCalledWith([
    review,
    blocker,
    { tag: "Needs design", color: "teal-mid", listed: true },
  ]);
  expect(toggle).toHaveBeenCalledWith("Needs design", true);
});

it("removes a tag from the list without taking it off the thread", async () => {
  act(() => root.render(<Harness />));
  await act(async () => byLabel("Remove Release blocker from the list")!.click());
  expect(listChange).toHaveBeenCalledWith([review, { ...blocker, listed: false }]);
  expect(byLabel("Release blocker")).toBeNull();
  expect(toggle).not.toHaveBeenCalled();
});

it("shows chips for a tagged row and nothing for an untagged one", () => {
  const environmentId = EnvironmentId.make("local");
  act(() =>
    root.render(
      <>
        <ThreadTagChips
          environmentId={environmentId}
          tags={["Review", "Spike", "Later"]}
          limit={2}
        />
        <ThreadTagChips environmentId={environmentId} tags={[]} limit={2} />
      </>,
    ),
  );
  expect(container.textContent).toBe("ReviewSpike+1");
});
