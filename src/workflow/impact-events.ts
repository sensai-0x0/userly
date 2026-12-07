// Observable activity for Product Impact (BE-M06): committed research commands mapped to trace steps,
// plus recent documentation runs. Only recorded activity appears; nothing is simulated. Clients poll
// with `after`; push streaming is deferred (plans/design-2.0/backend/phase-4-intelligence.md).
import { z } from 'zod';
import { artifactKind, identifier } from './artifacts.ts';
import type { JournalEntry, Project } from './contracts.ts';
import { phaseId } from './machine.ts';
import { impactContractVersion, stepOf, traceStep } from './impact.ts';
import { runRecord, type RunRecord } from './runs.ts';

export const impactEvent = z.strictObject({
  revision: z.number().int().min(1), at: z.iso.datetime(), phase: phaseId, action: identifier, actor: identifier,
  step: traceStep.nullable(), artifactId: identifier.nullable(), artifactKind: artifactKind.nullable(),
  stalePhases: z.array(phaseId), supersededArtifactIds: z.array(identifier),
});
export type ImpactEvent = z.infer<typeof impactEvent>;

export const runSummary = runRecord.pick({
  runId: true, stage: true, operation: true, status: true, source: true, provider: true, attempts: true,
  startedAt: true, finishedAt: true, steps: true,
});

export const impactEventsResponse = z.strictObject({
  contractVersion: z.literal(impactContractVersion),
  projectId: identifier,
  items: z.array(impactEvent),
  nextAfter: z.number().int().min(0).nullable(),
  runs: z.array(runSummary),
});
export type ImpactEventsResponse = z.infer<typeof impactEventsResponse>;

export function toImpactEvent(project: Project, entry: JournalEntry): ImpactEvent {
  const artifact = entry.outcome.artifactId ? project.artifacts.find(({ id }) => id === entry.outcome.artifactId) : undefined;
  return {
    revision: entry.revision, at: entry.at, phase: entry.phase, action: entry.action, actor: entry.actor,
    step: artifact ? stepOf(artifact.kind) : null, artifactId: artifact?.id ?? null, artifactKind: artifact?.kind ?? null,
    stalePhases: [...entry.outcome.stale], supersededArtifactIds: [...(entry.outcome.supersededArtifactIds ?? [])],
  };
}

export function summariseRun({ runId, stage, operation, status, source, provider, attempts, startedAt, finishedAt, steps }: RunRecord) {
  return { runId, stage, operation, status, source, provider, attempts, startedAt, finishedAt, steps: steps.map((item) => ({ ...item })) };
}
