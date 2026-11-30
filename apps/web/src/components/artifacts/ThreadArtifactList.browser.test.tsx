import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId, type ThreadArtifactLink } from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import { AsyncResult } from "effect/reactivity";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { ThreadArtifactsPanel } from "../chat/ThreadArtifactsPanel";
import { SidebarThreadArtifactsBadge } from "../sidebar/SidebarThreadArtifacts";

const state = vi.hoisted(() => ({
  canOpenInApp: true,
  canOperate: true,
  panelFails: false,
  artifacts: [] as unknown[],
  openInPanel: vi.fn(),
  openExternal: vi.fn(async () => {}),
  unlink: vi.fn(),
}));

vi.mock(import("~/browser/browserLinkTarget"), async (importOriginal) => ({
  ...(await importOriginal()),
  canOpenLinksInApp: () => state.canOpenInApp,
}));
vi.mock(import("~/browser/openFileInPreview"), async (importOriginal) => ({
  ...(await importOriginal()),
  openUrlInPreview: (async (input: { url: string }) => {
    state.openInPanel(input.url);
    return state.panelFails
      ? AsyncResult.failure(Cause.fail(new Error("no panel")))
      : AsyncResult.success(undefined);
  }) as never,
}));
vi.mock(import("~/localApi"), async (importOriginal) => ({
  ...(await importOriginal()),
  readLocalApi: (() => ({ shell: { openExternal: state.openExternal } })) as never,
}));
vi.mock(import("~/state/use-atom-command"), () => ({
  useAtomCommand: (() => async (input: unknown) => {
    state.unlink(input);
    return AsyncResult.success(undefined);
  }) as never,
}));
vi.mock(import("~/state/session"), async (importOriginal) => ({
  ...(await importOriginal()),
  useEnvironmentScope: () => state.canOperate,
}));
vi.mock(import("~/state/entities"), async (importOriginal) => ({
  ...(await importOriginal()),
  useQuietThreadShell: (() => ({ artifacts: state.artifacts })) as never,
}));

const threadRef = scopeThreadRef(EnvironmentId.make("environment"), ThreadId.make("thread"));
const artifacts: ReadonlyArray<ThreadArtifactLink> = [
  {
    url: "https://claude.ai/code/artifact/newest",
    title: "Error rate dashboard",
    publishedAt: "2026-11-26T10:00:00.000Z",
  },
  {
    url: "https://claude.ai/code/artifact/older",
    title: "Release notes",
    publishedAt: "2026-11-25T10:00:00.000Z",
  },
];

/** Sets what the mocks answer for one test, and clears the recorded calls after it. */
function arrange(
  overrides: { canOpenInApp?: boolean; panelFails?: boolean; canOperate?: boolean } = {},
): Disposable {
  state.canOpenInApp = overrides.canOpenInApp ?? true;
  state.panelFails = overrides.panelFails ?? false;
  state.canOperate = overrides.canOperate ?? true;
  state.artifacts = [...artifacts];
  return {
    [Symbol.dispose]: () => {
      state.openInPanel.mockClear();
      state.openExternal.mockClear();
      state.unlink.mockClear();
    },
  };
}

async function renderBadge() {
  const onOpenedInPanel = vi.fn();
  const screen = await render(
    <SidebarThreadArtifactsBadge
      artifacts={artifacts}
      threadRef={threadRef}
      onOpenedInPanel={onOpenedInPanel}
    />,
  );
  const badge = page.getByRole("button", { name: "2 published artifacts" });
  await expect.element(badge).toHaveTextContent("2");
  return { screen, badge, onOpenedInPanel };
}

it("lists a thread's artifacts newest first in the sidebar badge's hover card", async () => {
  using _state = arrange();
  const { screen, badge } = await renderBadge();
  await using _screen = screen;
  await userEvent.hover(badge);
  const list = page.getByRole("list", { name: "Artifacts" });
  await expect.element(list).toBeVisible();
  const titles = [...list.element().querySelectorAll("a")].map((link) => link.textContent);
  expect(titles[0]).toContain("Error rate dashboard");
  expect(titles[1]).toContain("Release notes");
});

it("opens an artifact in the browser panel and shows its thread", async () => {
  using _state = arrange();
  const { screen, badge, onOpenedInPanel } = await renderBadge();
  await using _screen = screen;
  await userEvent.hover(badge);
  await userEvent.click(page.getByRole("link", { name: /Release notes/ }));
  await vi.waitFor(() =>
    expect(state.openInPanel).toHaveBeenCalledWith("https://claude.ai/code/artifact/older"),
  );
  expect(onOpenedInPanel).toHaveBeenCalledOnce();
  expect(state.openExternal).not.toHaveBeenCalled();
});

it("uses the system browser on a modifier click, without a panel, or when the panel fails", async () => {
  {
    using _state = arrange();
    const { screen, badge, onOpenedInPanel } = await renderBadge();
    await using _screen = screen;
    await userEvent.click(badge, { modifiers: ["ControlOrMeta"] });
    await vi.waitFor(() =>
      expect(state.openExternal).toHaveBeenCalledWith("https://claude.ai/code/artifact/newest"),
    );
    expect(state.openInPanel).not.toHaveBeenCalled();
    expect(onOpenedInPanel).not.toHaveBeenCalled();
  }
  {
    using _state = arrange({ canOpenInApp: false });
    const { screen, badge } = await renderBadge();
    await using _screen = screen;
    await userEvent.click(badge);
    await vi.waitFor(() => expect(state.openExternal).toHaveBeenCalledOnce());
    expect(state.openInPanel).not.toHaveBeenCalled();
  }
  {
    using _state = arrange({ panelFails: true });
    const { screen, badge, onOpenedInPanel } = await renderBadge();
    await using _screen = screen;
    await userEvent.click(badge);
    await vi.waitFor(() => expect(state.openExternal).toHaveBeenCalledOnce());
    expect(state.openInPanel).toHaveBeenCalledOnce();
    expect(onOpenedInPanel).not.toHaveBeenCalled();
  }
});

it("lists artifacts in the thread details panel, opens them there, and removes them", async () => {
  using _state = arrange();
  await using _screen = await render(
    <ThreadArtifactsPanel environmentId={threadRef.environmentId} threadId={threadRef.threadId} />,
  );
  const section = page.getByRole("region", { name: "Artifacts" });
  await expect.element(section.getByRole("link", { name: /Error rate dashboard/ })).toBeVisible();
  await userEvent.click(section.getByRole("link", { name: /Error rate dashboard/ }));
  await vi.waitFor(() =>
    expect(state.openInPanel).toHaveBeenCalledWith("https://claude.ai/code/artifact/newest"),
  );
  await userEvent.hover(section.getByRole("link", { name: /Release notes/ }));
  await userEvent.click(
    section.getByRole("button", { name: "Remove Release notes from this thread" }),
  );
  await vi.waitFor(() =>
    expect(state.unlink).toHaveBeenCalledWith({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId, url: "https://claude.ai/code/artifact/older" },
    }),
  );
});

it("hides the details section without artifacts, and removal without operate access", async () => {
  {
    using _state = arrange();
    state.artifacts = [];
    await using _screen = await render(
      <ThreadArtifactsPanel
        environmentId={threadRef.environmentId}
        threadId={threadRef.threadId}
      />,
    );
    await expect.element(page.getByRole("region", { name: "Artifacts" })).not.toBeInTheDocument();
  }
  {
    using _state = arrange({ canOperate: false });
    await using _screen = await render(
      <ThreadArtifactsPanel
        environmentId={threadRef.environmentId}
        threadId={threadRef.threadId}
      />,
    );
    await expect.element(page.getByRole("link", { name: /Release notes/ })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Remove Release notes from this thread" }))
      .not.toBeInTheDocument();
  }
});
