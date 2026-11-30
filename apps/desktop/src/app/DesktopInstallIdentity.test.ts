// @effect-diagnostics nodeBuiltinImport:off - reads the build script and launcher as text to compare their ids.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import { assert, describe, it } from "@effect/vitest";

import { resolveLinuxDesktopEntryName } from "./DesktopEarlyElectronStartup.ts";
import { DESKTOP_APP_ID } from "./DesktopEnvironment.ts";

const repoRoot = NodePath.resolve(import.meta.dirname, "../../../..");
const read = (file: string) => NodeFS.readFileSync(NodePath.join(repoRoot, file), "utf8");

function buildIdentity(field: string): string {
  const block = /OFINITI_DESKTOP_IDENTITY = \{([\s\S]*?)\} as const;/u.exec(
    read("scripts/build-desktop-artifact.ts"),
  )?.[1];
  const value = new RegExp(`\\b${field}: "([^"]+)"`, "u").exec(block ?? "")?.[1];
  assert.isDefined(value, field);
  return value!;
}

// Linux groups windows with their launcher, and Windows notifications find their app, only when
// the installed ids and the running app's ids are the same.
describe("desktop install identity", () => {
  it("runs with the ids the installer registers", () => {
    assert.strictEqual(DESKTOP_APP_ID, buildIdentity("appId"));
    const linuxDesktopId = buildIdentity("linuxDesktopId");
    assert.strictEqual(resolveLinuxDesktopEntryName(false), `${linuxDesktopId}.desktop`);
    assert.strictEqual(resolveLinuxDesktopEntryName(true), `${linuxDesktopId}.Development.desktop`);
    assert.include(read("apps/desktop/scripts/electron-launcher.mjs"), `: "${DESKTOP_APP_ID}";`);
  });

  it("installs under the product name the build script uses", () => {
    const desktopPackage = JSON.parse(read("apps/desktop/package.json")) as {
      readonly productName: string;
    };
    assert.strictEqual(desktopPackage.productName, buildIdentity("productName"));
  });
});
