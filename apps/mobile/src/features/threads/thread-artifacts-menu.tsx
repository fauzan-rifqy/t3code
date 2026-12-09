import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import {
  AuthOrchestrationOperateScope,
  type EnvironmentId,
  type ThreadArtifactLink,
  type ThreadId,
} from "@t3tools/contracts";
import { msg, part, plural, useGT } from "gt-react-native";
import { Alert, Pressable } from "react-native";

import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { Menu } from "../../components/ui/Menu";
import { m } from "../../i18n/messages";
import { cn } from "../../lib/cn";
import { tryOpenExternalUrl } from "../../lib/openExternalUrl";
import { useEnvironmentScope } from "../../state/session";
import { threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import {
  OPEN_ARTIFACT_PREFIX,
  REMOVE_ARTIFACT_PREFIX,
  buildThreadArtifactMenuActions,
} from "./thread-artifacts-menu.logic";

export function ThreadArtifactsMenu({
  environmentId,
  threadId,
  artifacts,
  textClassName,
  iconTintClassName,
}: {
  environmentId: EnvironmentId;
  threadId: ThreadId;
  artifacts: ReadonlyArray<ThreadArtifactLink>;
  textClassName: string;
  iconTintClassName: string;
}) {
  const gt = useGT();
  const canRemove = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const unlink = useAtomCommand(threadEnvironment.unlinkArtifact, { reportFailure: false });
  if (artifacts.length === 0) return null;

  const handleAction = async (id: string) => {
    if (id.startsWith(OPEN_ARTIFACT_PREFIX)) {
      const opened = await tryOpenExternalUrl(id.slice(OPEN_ARTIFACT_PREFIX.length));
      if (!opened) Alert.alert(m(msg("Could not open the artifact")));
      return;
    }
    if (!id.startsWith(REMOVE_ARTIFACT_PREFIX)) return;
    const artifact = artifacts.find(
      (entry) => entry.url === id.slice(REMOVE_ARTIFACT_PREFIX.length),
    );
    if (artifact === undefined) return;
    const result = await unlink({ environmentId, input: { threadId, url: artifact.url } });
    if (result._tag === "Failure") {
      const failure = squashAtomCommandFailure(result);
      Alert.alert(
        m(msg("Could not remove the artifact")),
        failure instanceof Error ? failure.message : undefined,
      );
    }
  };

  const label = gt`${plural(
    { count: artifacts.length },
    {
      one: part`${{ count: artifacts.length }} published artifact`,
      other: part`${{ count: artifacts.length }} published artifacts`,
    },
  )}`;
  return (
    <Menu
      accessibilityLabel={label}
      actions={buildThreadArtifactMenuActions({
        artifacts,
        canRemove,
        removeTitle: gt`Remove from thread`,
      })}
      onPressAction={({ nativeEvent }) => void handleAction(nativeEvent.event)}
      shouldOpenOnLongPress={false}
    >
      <Pressable
        // Padding cancelled by negative margin grows the touch target into the row padding.
        className="-m-2.5 flex-row items-center gap-1 p-2.5"
        accessibilityRole="button"
        accessibilityLabel={label}
        testID={`thread-artifacts-${threadId}`}
        // Handle long-press so the row menu cannot also open on release.
        onLongPress={() => undefined}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      >
        <SymbolView name="macwindow" size={12} tintColorClassName={iconTintClassName} />
        <Text className={cn("text-xs tabular-nums", textClassName)}>{artifacts.length}</Text>
      </Pressable>
    </Menu>
  );
}
