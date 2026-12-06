// Deterministic gates. HOLD (409) = a prerequisite is missing and the request may succeed later;
// BLOCK (403) = the action is not permitted. Consent gates run when a job is accepted and again
// when it executes, so consent withdrawn in between stops the external action. Review and phase
// gates belong to the workflow server (ADR 0004); `requireApprovedReport` only reads its result.
import { conflict, forbidden, notFound, unprocessable } from '../lib/errors.ts';
import type { ConsentRecord, Repositories } from '../repositories/ports.ts';
import type { ConsentPurpose } from '../schemas/common.ts';
import type { WorkflowFinding, WorkflowFindings } from '../workflow/gateway.ts';

type ConsentReader = Pick<Repositories, 'consents'>;

/**
 * The supplied consent must belong to the project, be the participant's latest decision, be
 * granted, and cover every required purpose.
 */
export async function requireConsent(
  repos: ConsentReader,
  projectId: string,
  consentId: string,
  purposes: readonly ConsentPurpose[],
  participantId?: string,
): Promise<ConsentRecord> {
  const consent = await repos.consents.findById(projectId, consentId);
  if (!consent) throw notFound('Consent');
  if (participantId && consent.participant_id !== participantId) {
    throw unprocessable('CONSENT_PARTICIPANT_MISMATCH', 'The consent does not belong to this participant.');
  }
  const latest = await repos.consents.latestForParticipant(projectId, consent.participant_id);
  if (!latest || latest.id !== consent.id) {
    throw conflict('CONSENT_SUPERSEDED', 'A newer consent decision exists for this participant; use its id.');
  }
  if (!consent.granted) throw forbidden('CONSENT_NOT_GRANTED', 'The participant has not granted consent.');
  const missing = purposes.filter((purpose) => !consent.purposes.includes(purpose));
  if (missing.length > 0) throw forbidden('CONSENT_PURPOSE_MISSING', `Consent does not cover: ${missing.join(', ')}.`);
  return consent;
}

/** The participant's current (latest) consent must grant every purpose. */
export async function requireCurrentConsent(
  repos: ConsentReader,
  projectId: string,
  participantId: string,
  purposes: readonly ConsentPurpose[],
): Promise<ConsentRecord> {
  const latest = await repos.consents.latestForParticipant(projectId, participantId);
  if (!latest) throw conflict('CONSENT_REQUIRED', 'No consent has been recorded for this participant.');
  return requireConsent(repos, projectId, latest.id, purposes, participantId);
}

/**
 * Publication needs a ux_report that an independent reviewer approved at its current digest. The
 * workflow server decides approval; this only checks the result it returned.
 */
export function requireApprovedReport(
  findings: WorkflowFindings,
  artifactId: string,
  expectedDigest?: string,
): readonly WorkflowFinding[] {
  const report = findings.items.filter((finding) => finding.artifactId === artifactId);
  if (report.length === 0) throw notFound('Active ux_report artifact');
  if (expectedDigest && report.some((finding) => finding.artifactDigest !== expectedDigest)) {
    throw conflict('REPORT_CHANGED', 'The report changed after publication was requested; request it again.');
  }
  if (report.some((finding) => finding.status === 'blocked')) {
    throw conflict('REPORT_NOT_USABLE', 'An input of the report was superseded or its consent is no longer current; revise it in the workflow.');
  }
  if (report.some((finding) => finding.status !== 'approved')) {
    throw conflict('FINDINGS_NOT_APPROVED', 'The report needs approval by an independent reviewer in the workflow first.');
  }
  return report;
}
