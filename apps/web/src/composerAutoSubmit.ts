import { create } from "zustand";

import type { DraftId } from "./composerDraftStore";

/**
 * Drafts whose own composer sends what it holds as soon as it can, once. The composer owns
 * model, permission and workspace resolution for a send, so a task started elsewhere queues
 * here instead of launching the thread itself. In memory only: after a reload the task stays
 * in the composer for the user to send.
 */
const useComposerAutoSubmitStore = create<{ readonly draftIds: ReadonlySet<DraftId> }>(() => ({
  draftIds: new Set(),
}));

export function requestComposerAutoSubmit(draftId: DraftId): void {
  useComposerAutoSubmitStore.setState(({ draftIds }) => ({
    draftIds: new Set([...draftIds, draftId]),
  }));
}

/** True when a send was still queued for the draft; the caller then owns it. */
export function takeComposerAutoSubmit(draftId: DraftId): boolean {
  const { draftIds } = useComposerAutoSubmitStore.getState();
  if (!draftIds.has(draftId)) return false;
  const next = new Set(draftIds);
  next.delete(draftId);
  useComposerAutoSubmitStore.setState({ draftIds: next });
  return true;
}

export function useComposerAutoSubmitRequested(draftId: DraftId | null): boolean {
  return useComposerAutoSubmitStore((state) => draftId !== null && state.draftIds.has(draftId));
}
