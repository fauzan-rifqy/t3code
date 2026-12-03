import "~/index.css";
import type { ThreadTagColor, ThreadTagListEntry } from "@t3tools/contracts";
import { useState } from "react";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

const mocks = vi.hoisted(() => ({
  toggle: vi.fn<(tag: string, tagged: boolean) => void>(),
  listChange: vi.fn<(list: ReadonlyArray<ThreadTagListEntry>) => void>(),
  close: vi.fn(),
}));
// The view under test takes everything as props; keep the live state modules out.
vi.mock(import("~/state/entities"), () => ({ useThreadShell: () => null }) as never);
vi.mock(import("~/state/server"), () => ({ serverEnvironment: {} }) as never);
vi.mock(import("~/state/threads"), () => ({}) as never);
vi.mock(import("~/state/use-atom-command"), () => ({ useAtomCommand: () => vi.fn() }) as never);
vi.mock(
  import("~/state/use-orchestration-command"),
  () => ({ useOrchestrationCommand: () => vi.fn() }) as never,
);

import { render } from "../../../test/render";
import { ThreadTagPickerView } from "./ThreadTagPicker";

const review: ThreadTagListEntry = { tag: "Review", color: "blue-mid", listed: true };
const blocker: ThreadTagListEntry = { tag: "Release blocker", color: "red-mid", listed: true };
const spikeRemoved: ThreadTagListEntry = { tag: "Spike", color: "purple-light", listed: false };

function Harness(props: {
  readonly list?: ReadonlyArray<ThreadTagListEntry>;
  readonly threadTags?: ReadonlyArray<string>;
  readonly canEditList?: boolean;
  readonly initialColor?: ThreadTagColor;
}) {
  const [list, setList] = useState(props.list ?? [review, blocker, spikeRemoved]);
  const [threadTags, setThreadTags] = useState(props.threadTags ?? []);
  return (
    <ThreadTagPickerView
      threadTitle="Port call webhook retries"
      list={list}
      environmentTags={[]}
      threadTags={threadTags}
      canEditList={props.canEditList ?? true}
      initialColor={props.initialColor ?? "teal-mid"}
      onToggle={(tag, tagged) => {
        mocks.toggle(tag, tagged);
        setThreadTags((current) =>
          tagged ? [...current, tag] : current.filter((candidate) => candidate !== tag),
        );
      }}
      onListChange={async (next) => {
        mocks.listChange(next);
        setList(next);
        return true;
      }}
      onClose={mocks.close}
    />
  );
}

function tagButton(name: string) {
  return page.getByRole("button", { name, exact: true });
}

const field = () => page.getByRole("textbox", { name: "Find or create a tag" });

it("adds a second tag and stays open", async () => {
  mocks.toggle.mockClear();
  await using _screen = await render(<Harness threadTags={["Review"]} />);
  await tagButton("Release blocker").click();
  expect(mocks.toggle).toHaveBeenCalledWith("Release blocker", true);
  await expect.element(tagButton("Release blocker")).toHaveAttribute("aria-pressed", "true");
  await expect.element(tagButton("Review")).toHaveAttribute("aria-pressed", "true");
  await expect.element(page.getByRole("dialog")).toBeVisible();
});

it("takes a tag off the thread and keeps it in the list", async () => {
  mocks.toggle.mockClear();
  await using _screen = await render(<Harness threadTags={["Review"]} />);
  await tagButton("Review").click();
  expect(mocks.toggle).toHaveBeenCalledWith("Review", false);
  await expect.element(tagButton("Review")).toHaveAttribute("aria-pressed", "false");
});

it("creates a tag with the preselected colour on Enter", async () => {
  mocks.toggle.mockClear();
  mocks.listChange.mockClear();
  await using _screen = await render(<Harness />);
  await field().fill("Needs design");
  await expect.element(page.getByRole("radio", { name: "Teal, mid" })).toBeChecked();
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() =>
    expect(mocks.listChange).toHaveBeenCalledWith([
      review,
      blocker,
      spikeRemoved,
      { tag: "Needs design", color: "teal-mid", listed: true },
    ]),
  );
  expect(mocks.toggle).toHaveBeenCalledWith("Needs design", true);
  await expect.element(field()).toHaveValue("");
  await expect.element(tagButton("Needs design")).toHaveAttribute("aria-pressed", "true");
});

it("creates a tag in the colour picked before creating it", async () => {
  mocks.listChange.mockClear();
  await using _screen = await render(<Harness />);
  await field().fill("Needs design");
  await page.getByRole("radio", { name: "Purple, light" }).click();
  await page.getByRole("button", { name: "Create “Needs design”" }).click();
  await vi.waitFor(() =>
    expect(mocks.listChange.mock.lastCall?.[0].at(-1)).toEqual({
      tag: "Needs design",
      color: "purple-light",
      listed: true,
    }),
  );
});

it("matches an existing tag ignoring case instead of offering a near-duplicate", async () => {
  mocks.toggle.mockClear();
  await using _screen = await render(<Harness />);
  await field().fill("review");
  await expect.element(page.getByRole("button", { name: /Create/ })).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  expect(mocks.toggle).toHaveBeenCalledWith("Review", true);
});

it("removes a tag from the list without taking it off the thread", async () => {
  mocks.toggle.mockClear();
  mocks.listChange.mockClear();
  await using _screen = await render(<Harness threadTags={["Review"]} />);
  await page.getByRole("button", { name: "Remove Release blocker from the list" }).click();
  await vi.waitFor(() =>
    expect(mocks.listChange).toHaveBeenCalledWith([
      review,
      { ...blocker, listed: false },
      spikeRemoved,
    ]),
  );
  await expect.element(tagButton("Release blocker")).not.toBeInTheDocument();

  await page.getByRole("button", { name: "Remove Review from the list" }).click();
  await expect.element(page.getByText("Not in list")).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: /^Review/ }))
    .toHaveAttribute("aria-pressed", "true");
  expect(mocks.toggle).not.toHaveBeenCalled();
});

it("brings a removed tag back with its colour", async () => {
  mocks.toggle.mockClear();
  mocks.listChange.mockClear();
  await using _screen = await render(<Harness />);
  await field().fill("Spike");
  await expect.element(page.getByRole("radio", { name: "Purple, light" })).toBeChecked();
  await page.getByRole("button", { name: "Add “Spike” back" }).click();
  await vi.waitFor(() =>
    expect(mocks.listChange.mock.lastCall?.[0]).toContainEqual({ ...spikeRemoved, listed: true }),
  );
  expect(mocks.toggle).toHaveBeenCalledWith("Spike", true);
});

it("brings a removed tag back in a new colour", async () => {
  mocks.listChange.mockClear();
  await using _screen = await render(<Harness />);
  await field().fill("Spike");
  await page.getByRole("radio", { name: "Teal, deep" }).click();
  await page.getByRole("button", { name: "Add “Spike” back" }).click();
  await vi.waitFor(() =>
    expect(mocks.listChange.mock.lastCall?.[0]).toContainEqual({
      tag: "Spike",
      color: "teal-deep",
      listed: true,
    }),
  );
});

it("says a name is too long instead of offering it", async () => {
  await using _screen = await render(<Harness />);
  await field().fill("x".repeat(65));
  await expect.element(page.getByText("Tag names can be up to 64 characters.")).toBeVisible();
  await expect.element(page.getByRole("button", { name: /Create/ })).not.toBeInTheDocument();
});

it("offers no list changes without settings permission and says why", async () => {
  mocks.toggle.mockClear();
  await using _screen = await render(<Harness canEditList={false} />);
  await expect
    .element(page.getByRole("button", { name: "Remove Review from the list" }))
    .not.toBeInTheDocument();
  await tagButton("Review").click();
  expect(mocks.toggle).toHaveBeenCalledWith("Review", true);
  await field().fill("Needs design");
  await expect.element(page.getByRole("button", { name: /Create/ })).not.toBeInTheDocument();
  await expect
    .element(
      page.getByText("Changing the tag list needs permission to change this machine's settings."),
    )
    .toBeVisible();
});
