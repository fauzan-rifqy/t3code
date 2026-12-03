import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts";
import {
  resolveThreadTagColor,
  threadTagPaletteEntry,
} from "@t3tools/client-runtime/state/thread-tag-colors";
import { View } from "react-native";

import { AppText as Text } from "../../components/ui/AppText";
import { serverEnvironment } from "../../state/server";
import { useAppearancePreferences } from "../settings/appearance/AppearancePreferencesProvider";

/** Hidden from VoiceOver and TalkBack: the row's accessibility label names the tags. */
export function ThreadTagChips(props: {
  readonly environmentId: EnvironmentId;
  readonly tags: ReadonlyArray<string>;
  readonly limit: number;
}) {
  const colors = useAtomValue(serverEnvironment.threadTagColorsAtom(props.environmentId));
  const { themeAppearance } = useAppearancePreferences();
  const shown = props.tags.slice(0, props.limit);
  const more = props.tags.length - shown.length;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="flex-row flex-wrap items-center gap-1"
    >
      {shown.map((tag) => {
        const palette = threadTagPaletteEntry(resolveThreadTagColor(tag, colors));
        const chip = palette[themeAppearance];
        return (
          <View
            key={tag}
            className="h-5 max-w-40 flex-row items-center gap-1 rounded-full px-2"
            style={{ backgroundColor: chip.tint }}
          >
            <View className="size-1.5 rounded-full" style={{ backgroundColor: palette.swatch }} />
            <Text
              className="shrink font-t3-medium text-xs"
              style={{ color: chip.text }}
              numberOfLines={1}
            >
              {tag}
            </Text>
          </View>
        );
      })}
      {more > 0 ? (
        <View className="h-5 justify-center rounded-full bg-subtle px-2">
          <Text className="text-xs text-foreground-muted">+{more}</Text>
        </View>
      ) : null}
    </View>
  );
}
