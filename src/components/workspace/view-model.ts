// Pure display model for the research studio. No React, no I/O: every function maps an
// authoritative StageView to what the interface shows. Navigation never starts a run (EV-SM-03).
import { exceptionCatalogue, mayRetry, type ExceptionCode } from '../../workflow/exceptions.ts';
import type { ExecutionState, StatusReason } from '../../workflow/execution.ts';
import type { StageView } from '../../workflow/stage-http-contracts.ts';

export const pollIntervalMs = 1_000;

/** Longest wait between reconnection attempts. */
export const maxReconnectDelayMs = 30_000;

/**
 * Delay before reconnection attempt `attempt` (0-based): 1 s, 2 s, 4 s … capped at 30 s.
 * Deterministic, so the UI can say when the next attempt happens without inventing progress.
 */
export function reconnectDelayMs(attempt: number): number {
  const safe = Number.isFinite(attempt) && attempt > 0 ? Math.floor(attempt) : 0;
  return Math.min(maxReconnectDelayMs, 1_000 * 2 ** Math.min(safe, 15));
}

export type Badge = 'available' | 'incomplete' | 'blocked' | 'stale' | 'completed' | 'attention';
export type ActionId = 'start' | 'continue' | 'complete' | 'cancel' | 'retry' | 'reset' | 'reopen' | 'export' | 'approve';
export type Tone = 'neutral' | 'progress' | 'success' | 'error';

export const reasonText: Record<StatusReason, string> = {
  NOT_STARTED: 'Not started. Nothing runs until you start it.',
  MISSING_PREREQUISITES: 'Waiting for earlier documentation to be finished.',
  QUEUED: 'Queued. The run will begin shortly.',
  GATHERING_CONTEXT: 'Gathering the project context this stage needs.',
  AWAITING_INPUT: 'Waiting for your answer before continuing.',
  GENERATING: 'Preparing the draft from validated context.',
  VALIDATING: 'Checking the draft against the document structure.',
  AWAITING_REVIEW: 'Draft ready for your review.',
  AWAITING_APPROVAL: 'Waiting for an independent reviewer.',
  VALIDATED: 'Documentation finished and validated.',
  STALE: 'An input changed. Your content is kept; review what needs updating.',
  CANCELLED: 'Cancelled. The last saved checkpoint is kept.',
  FAILED: 'The run stopped. Saved work is safe.',
  INTERRUPTED: 'The run was interrupted. Saved work is safe.',
};

const stateHeadline: Record<ExecutionState, string> = {
  INACTIVE: 'Ready when you are',
  ACTIVE: 'In progress',
  FINISHED: 'Finished',
  ERROR: 'Needs attention',
};

const badgeLabel: Record<Badge, string> = {
  available: 'Available', incomplete: 'Incomplete', blocked: 'Blocked', stale: 'Stale', completed: 'Completed',
  attention: 'Needs attention',
};

export const actionLabel: Record<ActionId, string> = {
  start: 'Start documentation', continue: 'Continue documentation', complete: 'Mark complete', cancel: 'Cancel run', retry: 'Retry',
  reset: 'Reset stage', reopen: 'Reopen for revision', export: 'Export Markdown', approve: 'Approve for review',
};

export interface Recovery {
  recoverable: boolean;
  message: string;
  action: string;
  code: string | null;
  checkpointRevision: number | null;
}

export interface StageDisplay {
  headline: string;
  status: string;
  badge: Badge;
  badgeLabel: string;
  tone: Tone;
  actions: ActionId[];
  primary: ActionId | null;
  busy: boolean;
  announcement: string;
  /** Always false: opening or navigating to a stage never starts model work. */
  autoStart: false;
}

function isExceptionCode(code: string): code is ExceptionCode {
  return Object.hasOwn(exceptionCatalogue, code);
}

export function recoveryOf(view: StageView): Recovery {
  const { error, attempts, documentRevision } = view.execution;
  const code = error?.code ?? null;
  if (code && isExceptionCode(code)) {
    const policy = exceptionCatalogue[code];
    return {
      recoverable: mayRetry(code, attempts), message: policy.userMessage, action: policy.action, code,
      checkpointRevision: documentRevision,
    };
  }
  return {
    recoverable: false, message: reasonText[view.execution.reason], action: 'Reset the stage and try again.', code,
    checkpointRevision: documentRevision,
  };
}

export function badgeOf(view: StageView): Badge {
  const { state, reason } = view.execution;
  if (state === 'FINISHED') return 'completed';
  if (state === 'ERROR') return 'attention';
  if (state === 'ACTIVE') return 'incomplete';
  if (reason === 'STALE') return 'stale';
  if (!view.prerequisites.met) return 'blocked';
  return view.document || reason === 'CANCELLED' ? 'incomplete' : 'available';
}

export function actionsOf(view: StageView): ActionId[] {
  const { state, reason } = view.execution;
  const actions: ActionId[] = [];
  if (state === 'INACTIVE' && view.prerequisites.met) {
    actions.push(view.document || reason === 'CANCELLED' || reason === 'STALE' ? 'continue' : 'start');
  }
  if (state === 'ACTIVE') {
    // A reopened stage has no run: the user edits, then marks it complete once it validates.
    if (view.execution.runId === null) actions.push('complete');
    actions.push('cancel');
  }
  if (state === 'ERROR') {
    if (recoveryOf(view).recoverable) actions.push('retry');
    actions.push('reset');
  }
  if (state === 'FINISHED') {
    actions.push('reopen');
    if (view.readiness.humanApproval !== 'approved') actions.push('approve');
  }
  if (view.document) actions.push('export');
  return actions;
}

function toneOf(state: ExecutionState): Tone {
  return state === 'ACTIVE' ? 'progress' : state === 'FINISHED' ? 'success' : state === 'ERROR' ? 'error' : 'neutral';
}

/** Polite announcement text. Depends only on stage, state and reason, so it changes only when they do. */
export function announcementOf(view: StageView): string {
  return view.label + ': ' + stateHeadline[view.execution.state].toLowerCase() + '. ' + reasonText[view.execution.reason];
}

export function statusOf(view: StageView): string {
  const { state, reason } = view.execution;
  if (state === 'INACTIVE' && reason === 'NOT_STARTED' && !view.prerequisites.met) {
    return reasonText.MISSING_PREREQUISITES + ' Finish: ' + view.prerequisites.missing.join(', ') + '.';
  }
  if (reason === 'STALE' && view.execution.staleBecause.length) {
    return reasonText.STALE + ' Changed: ' + view.execution.staleBecause.join('; ') + '.';
  }
  return reasonText[reason];
}

export function displayStage(view: StageView): StageDisplay {
  const badge = badgeOf(view);
  const actions = actionsOf(view);
  const primary = actions.find((action) => action !== 'export') ?? null;
  return {
    headline: stateHeadline[view.execution.state],
    status: statusOf(view),
    badge, badgeLabel: badgeLabel[badge],
    tone: toneOf(view.execution.state),
    actions, primary,
    busy: view.execution.state === 'ACTIVE' && view.execution.reason !== 'AWAITING_INPUT' &&
      view.execution.reason !== 'AWAITING_REVIEW' && view.execution.reason !== 'AWAITING_APPROVAL',
    announcement: announcementOf(view),
    autoStart: false,
  };
}

/** Poll the workspace only while some stage is actively running. */
export function shouldPoll(stages: readonly StageView[]): boolean {
  return stages.some((stage) => stage.execution.state === 'ACTIVE');
}

/** Announcement for the stages whose state or reason changed since `previous`, or null. */
export function changeAnnouncement(previous: readonly StageView[] | null, next: readonly StageView[]): string | null {
  if (!previous) return null;
  const before = new Map(previous.map((stage) => [stage.stage, stage.execution.state + '/' + stage.execution.reason]));
  const changed = next.filter((stage) => {
    const prior = before.get(stage.stage);
    return prior !== undefined && prior !== stage.execution.state + '/' + stage.execution.reason;
  });
  return changed.length ? changed.map(announcementOf).join(' ') : null;
}

/** Whether a run currently owns the stage. Section edits and regeneration wait until none does. */
export function hasActiveRun(view: StageView): boolean {
  return view.execution.runId !== null;
}

/** Sections can be edited only without an active run, and a FINISHED stage must be reopened first. */
export function canEditSections(view: StageView): boolean {
  return !hasActiveRun(view) && view.execution.state !== 'FINISHED';
}

/** Regeneration needs no active run; on a FINISHED stage the server reopens the stage itself. */
export function canRegenerateSections(view: StageView): boolean {
  return !hasActiveRun(view);
}

/** Readiness, phrased so documentation completion is never mistaken for research completion. */
export function readinessNotes(view: StageView): string[] {
  const { readiness } = view;
  const notes = [
    readiness.documentValidation === 'passed' ? 'Documentation structure validated.' :
      readiness.documentValidation === 'failed' ? 'Documentation has validation findings.' : 'Documentation not yet validated.',
    readiness.researchReadiness === 'ready' ? 'Research gates report this stage ready.' :
      'Research not yet performed: documentation is a plan, not evidence.',
    readiness.evidenceCompleteness === 'complete' ? 'Evidence complete.' :
      readiness.evidenceCompleteness === 'partial' ? 'Evidence partial.' : 'No observed evidence recorded.',
    readiness.humanApproval === 'approved' ? 'Approved by a reviewer.' :
      readiness.humanApproval === 'pending' ? 'Approval pending.' : 'No approval requested.',
  ];
  return notes;
}
