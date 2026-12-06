import { EvidenceId } from '../packages/research-engine/src/schemas/evidence.ts';
import {
  registeredEvidence, registerEvidenceInput, type PhaseId, type Project, type RegisteredEvidence,
} from '../src/workflow/contracts.ts';
import { block, hold, parse } from './errors.ts';

const kindsByPhase: Record<RegisteredEvidence['phase'], readonly RegisteredEvidence['item']['kind'][]> = {
  survey: ['survey'],
  development: ['doc'],
  usability: ['observation', 'interview'],
  deployment: ['doc'],
};

export function findEvidence(project: Project, id: string): RegisteredEvidence | undefined {
  return project.mode === 'fixture' ? project.evidence?.find(({ item }) => item.id === id) : undefined;
}

export function registerFixtureEvidence(
  project: Project, phase: PhaseId, raw: unknown, author: string, revision: number, registeredAt: string,
): RegisteredEvidence {
  if (project.mode !== 'fixture') block('EVIDENCE_SCOPE_DENIED', 'Evidence registration is limited to synthetic fixture projects.');
  const item = parse(registerEvidenceInput, raw);
  const evidencePhase = parse(registeredEvidence.shape.phase, phase);
  if (!kindsByPhase[evidencePhase].includes(item.kind)) {
    block('EVIDENCE_SCOPE_DENIED', 'The evidence kind is outside the registration scope for this phase.');
  }
  if (findEvidence(project, item.id)) hold('EVIDENCE_ID_EXISTS', 'Use a new evidence ID to preserve the existing source.');
  return { item, phase: evidencePhase, revision, author, registeredAt };
}

/** Resolve an E<n> in its project and phase. Historic opaque references are fixture-only. */
export function verifyEvidenceSource(project: Project, id: string, phase: PhaseId): void {
  if (project.mode !== 'fixture') {
    block('EVIDENCE_SCOPE_DENIED', 'An authorised real-source register is required for this project.');
  }
  if (!EvidenceId.safeParse(id).success) return;
  const record = findEvidence(project, id);
  if (!record) hold('EVIDENCE_SOURCE_MISSING', 'Register the evidence ID in this project first.', [id]);
  if (record.phase !== phase || !kindsByPhase[record.phase].includes(record.item.kind)) {
    block('EVIDENCE_SCOPE_DENIED', 'The evidence source is outside this phase.');
  }
}
