import type { Snapshot } from './repository.ts';
import type { DraftKind, Workspace } from './workspace.ts';

/*
 * Pure workspace helpers with no runtime imports, so derived views such as
 * the progress model load in Node's test runner as well as in the browser.
 */

export function currentSnapshot(state: Workspace): Snapshot | undefined {
  return state.snapshots.find((snapshot) => snapshot.id === state.activeSnapshotId);
}

export function draftKey(state: Workspace, kind: DraftKind) {
  const { product, decision, audience, research_questions, privacy_posture, hypotheses, constraints } = state.brief;
  return JSON.stringify([
    kind, product, decision, state.journey, privacy_posture,
    hypotheses, kind === 'survey' ? [audience, research_questions, constraints] : null,
    state.linkedPath,
    state.activeSnapshotId,
  ]);
}
