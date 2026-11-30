import appCss from "../index.css?inline";
import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { render } from "../../test/render";
import { V2LifecycleRow } from "./chat/V2LifecycleRow";
import { SidebarBrand } from "./sidebar/SidebarChrome";

const TRIDENT_VIEW_BOX = "0 0 170 151";

function withAppCss(): Disposable {
  const style = document.createElement("style");
  style.textContent = appCss;
  document.head.append(style);
  return { [Symbol.dispose]: () => style.remove() };
}

describe("Ofiniti brand mark", () => {
  it("shows the trident and product name in the sidebar header", async () => {
    using _css = withAppCss();
    await using screen = await render(<SidebarBrand onBackdrop={false} />);

    // The header link only shows from the md breakpoint up.
    const home = screen.getByRole("link", { name: "Ofiniti Code home", includeHidden: true });
    expect(home.element().textContent).toContain("Ofiniti Code");
    const mark = home.element().querySelector("svg");
    expect(mark?.getAttribute("viewBox")).toBe(TRIDENT_VIEW_BOX);
    expect(getComputedStyle(mark!).color).toBe("rgb(119, 114, 241)");
  });

  it("marks the app's own thread creation with a muted trident", async () => {
    await using screen = await render(
      <V2LifecycleRow
        item={
          {
            type: "thread_created",
            title: null,
            targetThreadId: ThreadId.make("created"),
          } as never
        }
        environmentId={EnvironmentId.make("local")}
        runs={[]}
        onOpenThread={() => {}}
      />,
    );

    await expect.element(screen.getByText("Created thread")).toBeVisible();
    const mark = screen.container.querySelector('[data-v2-item-type="thread_created"] svg');
    expect(mark?.getAttribute("viewBox")).toBe(TRIDENT_VIEW_BOX);
    expect(mark?.classList.contains("text-icon-muted")).toBe(true);
  });
});
