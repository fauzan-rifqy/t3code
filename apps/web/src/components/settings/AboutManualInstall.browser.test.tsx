import type { DesktopUpdateState } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";

import { render } from "../../../test/render";
import { AboutSettingsPanel } from "./SettingsPanels";

const manualInstallState: DesktopUpdateState = {
  enabled: false,
  status: "disabled",
  channel: "latest",
  currentVersion: "1.2.0",
  hostArch: "arm64",
  appArch: "arm64",
  runningUnderArm64Translation: false,
  availableVersion: null,
  downloadedVersion: null,
  releaseNotes: [],
  omittedReleaseCount: 0,
  downloadPercent: null,
  checkedAt: null,
  message: "This build is updated by installing a new version.",
  errorContext: null,
  canRetry: false,
  manualInstall: true,
};

vi.mock("../../state/desktopUpdate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../state/desktopUpdate")>()),
  useDesktopUpdateState: () => manualInstallState,
}));
vi.mock("../../env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../env")>()),
  isElectron: true,
}));

it("tells a build without an update feed to install new versions, with no check action", async () => {
  await using screen = await render(<AboutSettingsPanel />, { router: "/settings/about" });

  await expect
    .element(screen.getByText("This build is updated by installing a new version."))
    .toBeVisible();
  expect(screen.getByRole("button", { name: /check for updates/iu }).elements()).toHaveLength(0);
});
