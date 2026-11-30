import { PRODUCT_ATTRIBUTION } from "@t3tools/shared/productAttribution";
import { describe, expect, it } from "vite-plus/test";

import { render, stubGlobal } from "../../../test/render";
import { OpenSourceLicensesPanel } from "./OpenSourceLicenses";
import { AboutSettingsPanel } from "./SettingsPanels";

const T3_GLYPH_VIEW_BOX = "15.5309 37 94.3941 56.96";

describe("product attribution", () => {
  it("states the origin on the About page", async () => {
    await using screen = await render(<AboutSettingsPanel />, { router: "/settings/about" });

    await expect.element(screen.getByText(PRODUCT_ATTRIBUTION)).toBeVisible();
    expect(screen.container.querySelector(`svg[viewBox="${T3_GLYPH_VIEW_BOX}"]`)).toBeNull();
  });

  it("states the origin and keeps the MIT notice on the licenses page", async () => {
    using _fetch = stubGlobal("fetch", () =>
      Promise.resolve(Response.json({ schemaVersion: 1, entries: [] })),
    );
    await using screen = await render(<OpenSourceLicensesPanel />, {
      router: "/settings/open-source-licenses",
    });

    await expect.element(screen.getByText(PRODUCT_ATTRIBUTION)).toBeVisible();
    await expect.element(screen.getByText(/Copyright \(c\) 2026 T3 Tools Inc\./u)).toBeVisible();
    expect(screen.container.querySelector(`svg[viewBox="${T3_GLYPH_VIEW_BOX}"]`)).toBeNull();
  });
});
