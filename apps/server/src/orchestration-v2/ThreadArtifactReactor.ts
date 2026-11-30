/**
 * Records the claude.ai Artifacts an agent publishes on the thread that published them, from the
 * finished `Artifact` tool call. The server reads the full tool result; clients only see it
 * compacted, so they cannot find the URL themselves.
 *
 * @module orchestration-v2/ThreadArtifactReactor
 */
import { CommandId, type OrchestrationV2DomainEvent, type ThreadId } from "@t3tools/contracts";
import * as KeyedLock from "@t3tools/shared/KeyedLock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import { forkParked } from "../serverActivation.ts";
import * as Orchestrator from "./Orchestrator.ts";
import { artifactToolEffect } from "./threadArtifacts.ts";

export class ThreadArtifactReactor extends Context.Service<
  ThreadArtifactReactor,
  {
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
    readonly handle: (event: OrchestrationV2DomainEvent) => Effect.Effect<void>;
  }
>()("t3/orchestration-v2/ThreadArtifactReactor") {}

const make = Effect.gen(function* () {
  const engine = yield* Orchestrator.OrchestratorV2;

  const handle: ThreadArtifactReactor["Service"]["handle"] = Effect.fnUntraced(
    function* (event) {
      if (event.type !== "turn-item.updated") return;
      const effect = artifactToolEffect(event.payload);
      if (effect === null) return;
      // A tool item reports `completed` more than once. Keying the command on the item makes the
      // orchestrator replay its receipt, so a repeat cannot undo the user removing the artifact.
      const commandId = CommandId.make(
        `server:thread-artifact:${event.threadId}:${event.payload.id}`,
      );
      yield* engine.dispatch(
        effect.kind === "publish"
          ? {
              type: "thread.artifact.link",
              commandId,
              threadId: event.threadId,
              url: effect.url,
              title: effect.title,
            }
          : {
              type: "thread.artifact.unlink",
              commandId,
              threadId: event.threadId,
              url: effect.url,
            },
      );
    },
    Effect.catchCause((cause) =>
      Effect.logWarning("recording a published artifact failed", { cause }),
    ),
  );

  const start: ThreadArtifactReactor["Service"]["start"] = Effect.fn("ThreadArtifactReactor.start")(
    function* () {
      const threadReactions = yield* KeyedLock.makeRunner<ThreadId>();
      yield* forkParked(
        Stream.runForEach(engine.streamDomainEvents, (event) =>
          event.type === "turn-item.updated"
            ? threadReactions.run(event.threadId, handle(event))
            : Effect.void,
        ).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("thread artifact event stream failed", { cause }),
          ),
        ),
      );
    },
  );

  return { start, handle } satisfies ThreadArtifactReactor["Service"];
});

export const layer = Layer.effect(ThreadArtifactReactor, make);
