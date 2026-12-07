// Shared read-only checks over workflow records for the Product Impact read models. Mirrors the
// gate's `usable` rule (server/verify.ts) without throwing, so derived views and the gate agree.
import type { ArtifactData, ArtifactKind } from './artifacts.ts';
import { producerOf, transitionsOf, type Artifact, type Project } from './contracts.ts';

/** Whether `workflow-3` defines a reviewer transition for this kind. */
export const reviewable = (kind: ArtifactKind) =>
  transitionsOf(producerOf(kind)).some((item) => item.role === 'reviewer' && item.artifact === kind);

export interface RecordContext {
  readonly project: Project;
  /** Evaluation time. Consent expiry is judged at this instant. */
  readonly now: string;
  readonly byId: ReadonlyMap<string, Artifact>;
}

export type Usability = 'ok' | 'stale' | 'unresolved' | 'consent';

export function recordContext(project: Project, now: string): RecordContext {
  return { project, now, byId: new Map(project.artifacts.map((item) => [item.id, item])) };
}

export const isActive = (artifact: Artifact) => artifact.supersededBy === undefined;
export const isApproved = (artifact: Artifact) => artifact.review?.digest === artifact.digest;
export const kindLabel = (kind: ArtifactKind) => kind.replaceAll('_', ' ');

export function consentRefs(artifact: Artifact): readonly string[] {
  if (artifact.kind === 'survey_readout' || artifact.kind === 'usability_readout') {
    return (artifact.data as ArtifactData<'survey_readout' | 'usability_readout'>).consentRefs;
  }
  return [];
}

/** Superseded inputs, unresolved inputs and missing, revoked or expired consent, followed through inputs. */
export function usability(ctx: RecordContext, artifact: Artifact, seen = new Set<string>()): Usability {
  if (seen.has(artifact.id)) return 'ok';
  seen.add(artifact.id);
  if (!isActive(artifact)) return 'stale';
  const now = Date.parse(ctx.now);
  const consentOk = consentRefs(artifact).every((id) => {
    const record = ctx.project.consents.find((item) => item.id === id);
    return record !== undefined && !record.revoked && Date.parse(record.expiresAt) > now;
  });
  if (!consentOk) return 'consent';
  for (const id of artifact.inputs) {
    const source = ctx.byId.get(id);
    if (!source) return 'unresolved';
    const result = usability(ctx, source, seen);
    if (result !== 'ok') return result;
  }
  return 'ok';
}

/** Reviewed at its current digest and usable now. */
export const trusted = (ctx: RecordContext, artifact: Artifact) => isApproved(artifact) && usability(ctx, artifact) === 'ok';

export const activeOf = (ctx: RecordContext, kind: ArtifactKind) =>
  ctx.project.artifacts.filter((item) => item.kind === kind && isActive(item));

export const latestActive = (ctx: RecordContext, kind: ArtifactKind) => activeOf(ctx, kind).at(-1);
