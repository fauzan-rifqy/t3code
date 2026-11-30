// @effect-diagnostics nodeBuiltinImport:off - reads the committed catalogs synchronously.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { PRODUCT_ATTRIBUTION as ATTRIBUTION } from "@t3tools/shared/productAttribution";
import { describe, expect, it } from "vite-plus/test";

// Upstream cherry-picks keep bringing these back.
// German compounds hyphenate the name: "T3-Code-Server".
const OLD_PRODUCT_NAMES = /T3[- ](?:Code|Connect|Chat)/u;
// T3 Chat is T3's own product; Ofiniti Connect's tunnel plans can still link an account there.
const T3_CHAT_ACCOUNT =
  /\b(?:link|linked|linking|unlink|unlinking|paid|your|upgrade on|upgrade to) T3 Chat\b|\bT3 Chat (?:account|link|linking|unlinking|sub|Pro|Premier)\b/giu;

const CATALOG_DIRS = [
  "apps/web/src/i18n/translations",
  "apps/mobile/src/i18n/translations",
  "apps/desktop/src/i18n/translations",
];

type Catalogs = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

function namesOldProduct(english: unknown): boolean {
  const text = JSON.stringify(english).replaceAll(ATTRIBUTION, "").replace(T3_CHAT_ACCOUNT, "");
  return OLD_PRODUCT_NAMES.test(text);
}

// Locales are judged by their key's English, since the allowed phrasing is English.
function oldProductNameEntries(catalogs: Catalogs): string[] {
  const english = catalogs["en"] ?? {};
  return Object.entries(catalogs).flatMap(([locale, catalog]) =>
    Object.entries(catalog)
      .filter(([key, value]) => {
        if (!OLD_PRODUCT_NAMES.test(JSON.stringify(value))) return false;
        return key in english ? namesOldProduct(english[key]) : true;
      })
      .map(([key]) => `${locale}:${key}`),
  );
}

function readCatalogs(dir: string): Catalogs {
  const absolute = NodePath.resolve(import.meta.dirname, "..", dir);
  return Object.fromEntries(
    NodeFS.readdirSync(absolute)
      .filter((file) => file.endsWith(".json"))
      .map((file) => [
        NodePath.basename(file, ".json"),
        JSON.parse(NodeFS.readFileSync(NodePath.join(absolute, file), "utf8")),
      ]),
  );
}

describe("shipped translation catalogs", () => {
  it.each(CATALOG_DIRS)("name the product Ofiniti in %s", (dir) => {
    expect(oldProductNameEntries(readCatalogs(dir))).toEqual([]);
  });

  it("flag an old product name in any locale, but keep the attribution and T3 Chat accounts", () => {
    const catalogs: Catalogs = {
      en: {
        restart: "Restart T3 Code to apply the update.",
        about: ATTRIBUTION,
        upgrade: "Upgrade on T3 Chat",
        tunnels: ["Link ", { i: 1 }, " through T3 Connect."],
      },
      de: {
        restart: "Starte T3 Code neu, um das Update anzuwenden.",
        about: ATTRIBUTION,
        upgrade: "Auf T3 Chat upgraden",
        tunnels: ["Verknüpfe ", { i: 1 }, " über T3 Connect."],
        server: "Ein anderer T3-Code-Server läuft.",
      },
    };

    expect(oldProductNameEntries(catalogs)).toEqual([
      "en:restart",
      "en:tunnels",
      "de:restart",
      "de:tunnels",
      "de:server",
    ]);
  });
});
