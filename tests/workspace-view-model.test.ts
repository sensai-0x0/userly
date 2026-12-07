// Phase 7: pure studio display model. Covers every state/reason, action availability,
// the no-auto-start rule (EV-SM-03) and announcement stability (EV-SM-21).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  actionsOf, announcementOf, badgeOf, canEditSections, canRegenerateSections, changeAnnouncement, displayStage, reasonText, readinessNotes, reconnectDelayMs, recoveryOf, shouldPoll,
} from '../src/components/workspace/view-model.ts';
import { legalReasons, executionStates, type ExecutionState, type StatusReason } from '../src/workflow/execution.ts';
import type { StageView } from '../src/workflow/stage-http-contracts.ts';

const at = '2026-12-06T00:00:00.000Z';

function view(state: ExecutionState, reason: StatusReason, overrides: Partial<StageView> = {},
  execution: Partial<StageView['execution']> = {}): StageView {
  return {
    stage: 'discovery', label: 'Discovery', summary: 's', phases: ['context', 'survey'], gates: ['G01', 'G02'],
    execution: {
      projectId: 'fixture', stage: 'discovery', state, reason, revision: 3, runId: null, attempts: 1,
      documentRevision: null, error: null, staleBecause: [], updatedAt: at, ...execution,
    },
    readiness: {
      execution: state, documentValidation: 'not_validated', evidenceCompleteness: 'none', researchReadiness: 'not_started',
      humanApproval: 'not_requested', evidenceValidity: 'unverified', publicationEligibility: 'ineligible',
    },
    prerequisites: { met: true, missing: [] },
    collaborator: { role: 'UX researcher', objective: 'o', interactionStyle: 'i', expectedArtifacts: ['research_brief'] },
    document: null, questions: [], generation: { provider: 'Local templates', source: 'deterministic', model: null },
    ...overrides,
  };
}

const documentHeader = {
  kind: 'research_brief', title: 'Research brief', revision: 2, validation: 'passed' as const, reason: 'generated',
  createdAt: at, hasConflict: false,
};

test('every legal state/reason pair has plain-language text and a display model', () => {
  for (const state of executionStates) {
    for (const reason of legalReasons[state]) {
      const display = displayStage(view(state, reason));
      assert.ok(reasonText[reason].length > 10, reason);
      assert.ok(display.status.length > 0);
      assert.equal(display.autoStart, false);
      assert.doesNotMatch(display.status, /stack|prompt/i);
    }
  }
});

test('EV-SM-03: INACTIVE never yields an automatic start; start is only an explicit action', () => {
  for (const reason of legalReasons.INACTIVE) {
    const display = displayStage(view('INACTIVE', reason));
    assert.equal(display.autoStart, false);
    assert.equal(display.busy, false);
  }
  assert.deepEqual(actionsOf(view('INACTIVE', 'NOT_STARTED')), ['start']);
  assert.deepEqual(actionsOf(view('INACTIVE', 'CANCELLED')), ['continue']);
  assert.deepEqual(actionsOf(view('INACTIVE', 'STALE', { document: documentHeader })), ['continue', 'export']);
  assert.deepEqual(actionsOf(view('INACTIVE', 'NOT_STARTED', { prerequisites: { met: false, missing: ['ideation'] } })), []);
});

test('actions per state', () => {
  const running = view('ACTIVE', 'GENERATING', {}, { runId: 'run_abcdef12' });
  assert.deepEqual(actionsOf(running), ['cancel']);
  assert.equal(canEditSections(running), false);
  assert.equal(canRegenerateSections(running), false);
  const reopened = view('ACTIVE', 'AWAITING_INPUT', { document: documentHeader });
  assert.deepEqual(actionsOf(reopened), ['complete', 'cancel', 'export']);
  assert.equal(displayStage(reopened).primary, 'complete');
  assert.equal(canEditSections(reopened), true);
  const finished = view('FINISHED', 'VALIDATED', { document: documentHeader });
  assert.equal(canEditSections(finished), false, 'a FINISHED stage must be reopened before editing');
  assert.equal(canRegenerateSections(finished), true, 'regenerate reopens server-side');
  assert.deepEqual(actionsOf(view('FINISHED', 'VALIDATED', { document: documentHeader })), ['reopen', 'approve', 'export']);
  const approved = view('FINISHED', 'VALIDATED', { document: documentHeader });
  approved.readiness = { ...approved.readiness, humanApproval: 'approved' };
  assert.deepEqual(actionsOf(approved), ['reopen', 'export']);
  const transient = view('ERROR', 'FAILED', {}, { error: { code: 'RATE_LIMITED', message: 'busy' }, attempts: 1 });
  assert.deepEqual(actionsOf(transient), ['retry', 'reset']);
  const exhausted = view('ERROR', 'FAILED', {}, { error: { code: 'RATE_LIMITED', message: 'busy' }, attempts: 3 });
  assert.deepEqual(actionsOf(exhausted), ['reset']);
  const denied = view('ERROR', 'FAILED', {}, { error: { code: 'AUTHORIZATION_DENIED', message: 'no' } });
  assert.deepEqual(actionsOf(denied), ['reset']);
  assert.equal(displayStage(denied).primary, 'reset');
});

test('badges distinguish available, incomplete, blocked, stale, completed and attention', () => {
  assert.equal(badgeOf(view('INACTIVE', 'NOT_STARTED')), 'available');
  assert.equal(badgeOf(view('INACTIVE', 'NOT_STARTED', { prerequisites: { met: false, missing: ['ideation'] } })), 'blocked');
  assert.equal(badgeOf(view('INACTIVE', 'CANCELLED')), 'incomplete');
  assert.equal(badgeOf(view('INACTIVE', 'STALE')), 'stale');
  assert.equal(badgeOf(view('ACTIVE', 'QUEUED')), 'incomplete');
  assert.equal(badgeOf(view('FINISHED', 'VALIDATED')), 'completed');
  assert.equal(badgeOf(view('ERROR', 'INTERRUPTED')), 'attention');
});

test('error recovery is described from the catalogue without diagnostics', () => {
  const failed = view('ERROR', 'FAILED', {}, { error: { code: 'MODEL_TIMEOUT', message: 'internal detail' }, documentRevision: 4 });
  const recovery = recoveryOf(failed);
  assert.equal(recovery.recoverable, true);
  assert.equal(recovery.checkpointRevision, 4);
  assert.doesNotMatch(recovery.message, /internal detail/);
  const unknown = recoveryOf(view('ERROR', 'INTERRUPTED', {}, { error: { code: 'SOMETHING_ELSE', message: 'x' } }));
  assert.equal(unknown.recoverable, false);
});

test('announcements change only when state or reason change', () => {
  const before = [view('ACTIVE', 'GENERATING')];
  const sameReason = [view('ACTIVE', 'GENERATING', {}, { revision: 9, updatedAt: '2026-12-06T00:00:05.000Z' })];
  assert.equal(changeAnnouncement(before, sameReason), null);
  assert.equal(changeAnnouncement(null, before), null);
  const validated = [view('FINISHED', 'VALIDATED')];
  assert.equal(changeAnnouncement(before, validated), announcementOf(validated[0]));
  assert.match(announcementOf(validated[0]), /^Discovery: finished\./);
});

test('polling runs only while a stage is ACTIVE', () => {
  assert.equal(shouldPoll([view('INACTIVE', 'NOT_STARTED'), view('FINISHED', 'VALIDATED')]), false);
  assert.equal(shouldPoll([view('ACTIVE', 'AWAITING_INPUT')]), true);
});

test('EV-SM-10: readiness never presents documentation as research evidence', () => {
  const notes = readinessNotes(view('FINISHED', 'VALIDATED'));
  assert.ok(notes.includes('Research not yet performed: documentation is a plan, not evidence.'));
  assert.ok(notes.includes('No observed evidence recorded.'));
});

test('reconnection backs off from 1 s to a 30 s ceiling and never returns nonsense', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(reconnectDelayMs), [1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000]);
  assert.equal(reconnectDelayMs(-1), 1_000);
  assert.equal(reconnectDelayMs(Number.NaN), 1_000);
  assert.equal(reconnectDelayMs(10_000), 30_000);
});
