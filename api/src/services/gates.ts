// Deterministic gates. HOLD (409) = a prerequisite is missing and the request may succeed later;
// BLOCK (403) = the action is not permitted. Gates run when a job is accepted and again when it
// executes, so consent withdrawn in between stops the external action.
import { conflict, forbidden, notFound, unprocessable } from '../lib/errors.ts';
import type { Repositories } from '../container.ts';
import type { ConsentRecord } from '../repositories/consents.ts';
import type { FindingRecord } from '../repositories/research.ts';
import type { ConsentPurpose, Phase } from '../schemas/common.ts';
import { phases } from '../schemas/common.ts';

/**
 * The supplied consent must belong to the project, be the participant's latest decision, be
 * granted, and cover every required purpose.
 */
export function requireConsent(
  repos: Repositories,
  projectId: string,
  consentId: string,
  purposes: readonly ConsentPurpose[],
  participantId?: string,
): ConsentRecord {
  const consent = repos.consents.findById(consentId);
  if (!consent || consent.project_id !== projectId) throw notFound('Consent');
  if (participantId && consent.participant_id !== participantId) {
    throw unprocessable('CONSENT_PARTICIPANT_MISMATCH', 'The consent does not belong to this participant.');
  }
  const latest = repos.consents.latestForParticipant(projectId, consent.participant_id);
  if (!latest || latest.id !== consent.id) {
    throw conflict('CONSENT_SUPERSEDED', 'A newer consent decision exists for this participant; use its id.');
  }
  if (!consent.granted) throw forbidden('CONSENT_NOT_GRANTED', 'The participant has not granted consent.');
  const missing = purposes.filter((purpose) => !consent.purposes.includes(purpose));
  if (missing.length > 0) {
    throw forbidden('CONSENT_PURPOSE_MISSING', `Consent does not cover: ${missing.join(', ')}.`);
  }
  return consent;
}

/** The participant's current (latest) consent must grant every purpose. */
export function requireCurrentConsent(
  repos: Repositories,
  projectId: string,
  participantId: string,
  purposes: readonly ConsentPurpose[],
): ConsentRecord {
  const latest = repos.consents.latestForParticipant(projectId, participantId);
  if (!latest) throw conflict('CONSENT_REQUIRED', 'No consent has been recorded for this participant.');
  return requireConsent(repos, projectId, latest.id, purposes, participantId);
}

/** Publication and other external writes need every finding approved by a human reviewer. */
export function requireApprovedFindings(repos: Repositories, projectId: string, findingIds: readonly string[]): readonly FindingRecord[] {
  const findings = repos.findings.findMany(projectId, [...new Set(findingIds)]);
  if (findings.length !== new Set(findingIds).size) throw notFound('One or more findings');
  const pending = findings.filter((finding) => finding.status !== 'approved');
  if (pending.length > 0) {
    throw conflict('FINDINGS_NOT_APPROVED', `Findings need reviewer approval first: ${pending.map((finding) => finding.id).join(', ')}.`);
  }
  return findings;
}

/**
 * Phase policy: one step forward at a time; any step back. Moving past DISCOVERY requires at
 * least one approved finding as evidence the previous phase produced validated research.
 */
export function evaluatePhaseTransition(current: Phase, target: Phase, approvedFindings: number): void {
  const from = phases.indexOf(current);
  const to = phases.indexOf(target);
  if (to === from) throw conflict('PHASE_UNCHANGED', `The project is already in ${target}.`);
  if (to > from + 1) {
    throw conflict('PHASE_SKIP', `Advance one phase at a time; the next phase is ${phases[from + 1]}.`);
  }
  if (to > from && to > phases.indexOf('DISCOVERY') && approvedFindings === 0) {
    throw conflict('PHASE_PREREQUISITE', `Moving to ${target} requires at least one approved finding.`);
  }
}
