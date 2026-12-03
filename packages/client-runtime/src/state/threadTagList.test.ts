import { EnvironmentId, type ThreadTagListEntry } from "@t3tools/contracts";
import { Atom, AtomRegistry } from "effect/reactivity";
import { describe, expect, it } from "vite-plus/test";

import { derivedThreadTagColor, THREAD_TAG_COLORS } from "./threadTagColors.ts";
import {
  buildThreadTagPicker,
  createThreadTagAtoms,
  nextThreadTagList,
  randomUnusedThreadTagColor,
  recordedThreadTagColors,
} from "./threadTagList.ts";

const review: ThreadTagListEntry = { tag: "Review", color: "blue-mid", listed: true };
const blocker: ThreadTagListEntry = { tag: "Release blocker", color: "red-mid", listed: true };
const spikeRemoved: ThreadTagListEntry = { tag: "Spike", color: "purple-light", listed: false };

function picker(
  overrides: Partial<Parameters<typeof buildThreadTagPicker>[0]> = {},
): ReturnType<typeof buildThreadTagPicker> {
  return buildThreadTagPicker({
    list: [review, blocker, spikeRemoved],
    environmentTags: [],
    threadTags: [],
    query: "",
    ...overrides,
  });
}

describe("buildThreadTagPicker", () => {
  it("lists listed tags with their colours and marks the thread's tags", () => {
    expect(picker({ threadTags: ["Review"] }).entries).toEqual([
      { tag: "Review", color: "blue-mid", applied: true, listed: true },
      { tag: "Release blocker", color: "red-mid", applied: false, listed: true },
    ]);
  });

  it("lists an unrecorded tag found on threads with its derived colour", () => {
    const entries = picker({ environmentTags: ["legacy", "Review"] }).entries;
    expect(entries.map((entry) => entry.tag)).toEqual(["Review", "Release blocker", "legacy"]);
    expect(entries[2]?.color).toBe(derivedThreadTagColor("legacy"));
  });

  it("does not bring a removed tag back because other threads carry it", () => {
    expect(picker({ environmentTags: ["Spike"] }).entries.map((entry) => entry.tag)).toEqual([
      "Review",
      "Release blocker",
    ]);
  });

  it("keeps a removed tag this thread carries, so it can be taken off", () => {
    expect(picker({ threadTags: ["Spike"] }).entries).toContainEqual({
      tag: "Spike",
      color: "purple-light",
      applied: true,
      listed: false,
    });
  });

  it("matches ignoring case and offers no create option for an existing tag", () => {
    const result = picker({ query: "  review " });
    expect(result.entries.map((entry) => entry.tag)).toEqual(["Review"]);
    expect(result.draft).toBeNull();
  });

  it("puts the exact match first", () => {
    const result = picker({
      list: [{ tag: "Code review", color: "teal-mid", listed: true }, review],
      query: "review",
    });
    expect(result.entries.map((entry) => entry.tag)).toEqual(["Review", "Code review"]);
  });

  it("offers to create a new tag with the exact text typed", () => {
    expect(picker({ query: " Needs design " }).draft).toEqual({
      kind: "create",
      tag: "Needs design",
    });
  });

  it("offers a removed tag back with its recorded colour", () => {
    expect(picker({ query: "spike" }).draft).toEqual({
      kind: "restore",
      tag: "Spike",
      color: "purple-light",
    });
  });

  it("offers a removed tag back even while this thread still carries it", () => {
    const result = picker({ threadTags: ["Spike"], query: "Spike" });
    expect(result.entries.map((entry) => entry.tag)).toEqual(["Spike"]);
    expect(result.draft).toEqual({ kind: "restore", tag: "Spike", color: "purple-light" });
  });

  it("refuses a name over 64 characters", () => {
    expect(picker({ query: "x".repeat(65) }).draft).toEqual({ kind: "too-long" });
    expect(picker({ query: "x".repeat(64) }).draft).toEqual({
      kind: "create",
      tag: "x".repeat(64),
    });
  });
});

describe("nextThreadTagList", () => {
  it("adds a new tag to the end of the list", () => {
    expect(nextThreadTagList([review], { kind: "list", tag: "Spike", color: "teal-deep" })).toEqual(
      {
        _tag: "Updated",
        list: [review, { tag: "Spike", color: "teal-deep", listed: true }],
      },
    );
  });

  it("hides a tag from the list and keeps its colour", () => {
    expect(
      nextThreadTagList([review], { kind: "unlist", tag: "Review", color: "red-light" }),
    ).toEqual({ _tag: "Updated", list: [{ ...review, listed: false }] });
  });

  it("records the colour an unrecorded tag shows when it leaves the list", () => {
    const color = derivedThreadTagColor("legacy");
    expect(nextThreadTagList([], { kind: "unlist", tag: "legacy", color })).toEqual({
      _tag: "Updated",
      list: [{ tag: "legacy", color, listed: false }],
    });
  });

  it("brings a removed tag back with its colour, or recolours it", () => {
    expect(
      nextThreadTagList([spikeRemoved], { kind: "list", tag: "Spike", color: "purple-light" }),
    ).toEqual({ _tag: "Updated", list: [{ ...spikeRemoved, listed: true }] });
    expect(
      nextThreadTagList([spikeRemoved], { kind: "list", tag: "Spike", color: "teal-deep" }),
    ).toEqual({ _tag: "Updated", list: [{ tag: "Spike", color: "teal-deep", listed: true }] });
  });

  it("forgets the oldest removed tag to stay within 100 entries", () => {
    const list = Array.from({ length: 100 }, (_, index) => ({
      tag: `Tag ${index}`,
      color: "blue-mid" as const,
      listed: index !== 3 && index !== 7,
    }));
    const result = nextThreadTagList(list, { kind: "list", tag: "New", color: "red-mid" });
    expect(result._tag).toBe("Updated");
    if (result._tag !== "Updated") return;
    expect(result.list).toHaveLength(100);
    expect(result.list.some((entry) => entry.tag === "Tag 3")).toBe(false);
    expect(result.list.some((entry) => entry.tag === "Tag 7")).toBe(true);
    expect(result.list.at(-1)).toEqual({ tag: "New", color: "red-mid", listed: true });
  });

  it("refuses a new tag when 100 tags are listed", () => {
    const list = Array.from({ length: 100 }, (_, index) => ({
      tag: `Tag ${index}`,
      color: "blue-mid" as const,
      listed: true,
    }));
    expect(nextThreadTagList(list, { kind: "list", tag: "New", color: "red-mid" })).toEqual({
      _tag: "Full",
    });
  });
});

describe("randomUnusedThreadTagColor", () => {
  it("avoids colours that listed tags use", () => {
    const list = [review, blocker];
    for (let step = 0; step < 21; step += 1) {
      const color = randomUnusedThreadTagColor(list, () => step / 21);
      expect(color).not.toBe("blue-mid");
      expect(color).not.toBe("red-mid");
    }
  });

  it("ignores colours of removed tags", () => {
    const list: ThreadTagListEntry[] = THREAD_TAG_COLORS.filter(
      (color) => color !== "purple-light",
    ).map((color) => ({ tag: color, color, listed: true }));
    expect(randomUnusedThreadTagColor([...list, spikeRemoved], () => 0.5)).toBe("purple-light");
  });

  it("picks from all 21 once every colour is used", () => {
    const list = THREAD_TAG_COLORS.map((color) => ({ tag: color, color, listed: true }));
    expect(randomUnusedThreadTagColor(list, () => 0)).toBe(THREAD_TAG_COLORS[0]);
    expect(randomUnusedThreadTagColor(list, () => 0.999)).toBe(THREAD_TAG_COLORS[20]);
  });
});

describe("recordedThreadTagColors", () => {
  it("keeps colours of removed tags", () => {
    expect(recordedThreadTagColors([review, spikeRemoved]).get("Spike")).toBe("purple-light");
  });
});

describe("createThreadTagAtoms", () => {
  const environmentId = EnvironmentId.make("environment-a");

  it("maps recorded colours and keeps the map while unrelated settings change", () => {
    const settings = Atom.make<{
      readonly threadTagList: ReadonlyArray<ThreadTagListEntry>;
      readonly other: number;
    } | null>({ threadTagList: [review, spikeRemoved], other: 1 });
    const { threadTagColorsAtom } = createThreadTagAtoms(() => settings);
    const registry = AtomRegistry.make();
    const colorsAtom = threadTagColorsAtom(environmentId);
    const unmount = registry.mount(colorsAtom);

    const first = registry.get(colorsAtom);
    expect([...first]).toEqual([
      ["Review", "blue-mid"],
      ["Spike", "purple-light"],
    ]);
    registry.set(settings, { threadTagList: [{ ...review }, { ...spikeRemoved }], other: 2 });
    expect(registry.get(colorsAtom)).toBe(first);
    registry.set(settings, { threadTagList: [{ ...review, color: "teal-mid" }], other: 2 });
    expect(registry.get(colorsAtom).get("Review")).toBe("teal-mid");

    registry.set(settings, null);
    expect(registry.get(colorsAtom).size).toBe(0);
    unmount();
    registry.dispose();
  });
});
