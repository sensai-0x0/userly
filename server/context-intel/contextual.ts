// Optional contextual intelligence (RF-08, master prompt "Optional Contextual Intelligence
// Subgraph"). Off by default and never a prerequisite for research. Consent is checked before any
// collection; declared preferences outrank inferred ones; inference is deterministic and limited to
// allow-listed communication dimensions, so page content can supply evidence but never instructions.
// Sensitive traits cannot be produced because only the allow-listed dimensions exist.
import { preference as preferenceSchema, type Preference } from '../../src/workflow/capability-contracts.ts';
import type { CollectFailure, ContextSource } from './website-source.ts';

/** The only dimensions this feature may infer. */
export const inferableDimensions = ['technical_depth', 'terminology'] as const;

const technicalTerms = new Set(['api', 'apis', 'sdk', 'sdks', 'typescript', 'javascript', 'python', 'endpoint', 'endpoints', 'schema', 'cli', 'repository', 'kubernetes']);
const inferenceTtlMs = 30 * 24 * 60 * 60 * 1_000;

export interface Consent { readonly granted: boolean; readonly ref: string | null; readonly purpose: string }

export interface RefreshRequest {
  readonly subjectId: string;
  readonly tenantId: string;
  readonly consent: Consent;
  readonly declared: readonly Preference[];
  readonly sourceRefs: ReadonlyArray<{ readonly source: 'website'; readonly url: string }>;
}

export interface RefreshResult {
  readonly status: 'disabled' | 'no_consent' | 'completed' | 'partial';
  readonly preferences: readonly Preference[];
  readonly failures: ReadonlyArray<{ readonly ref: string; readonly code: CollectFailure | 'SOURCE_NOT_ALLOWED' }>;
}

export interface ContextualIntelligenceOptions {
  readonly enabled: boolean;
  readonly sources: Readonly<Partial<Record<'website', ContextSource>>>;
  readonly now: () => string;
}

function infer(text: string, evidenceRef: string, request: RefreshRequest, now: string): Preference | null {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const technical = new Set(words.filter((word) => technicalTerms.has(word))).size;
  if (technical < 2) return null;
  const candidate: Preference = {
    contractVersion: 'capability-1', subjectId: request.subjectId, tenantId: request.tenantId, origin: 'inferred',
    purpose: request.consent.purpose, value: { technical_depth: 'technical' }, sourceRefs: [evidenceRef], evidenceRefs: [evidenceRef],
    freshness: { observedAt: now, expiresAt: new Date(Date.parse(now) + inferenceTtlMs).toISOString() },
    reviewState: 'tentative', revision: 1, consentRef: request.consent.ref,
  };
  return preferenceSchema.parse(candidate);
}

export function createContextualIntelligence({ enabled, sources, now }: ContextualIntelligenceOptions) {
  const inferred = new Map<string, Preference[]>();
  const key = (tenantId: string, subjectId: string) => JSON.stringify([tenantId, subjectId]);
  const preferences = (tenantId: string, subjectId: string, declared: readonly Preference[]) =>
    [...declared, ...(inferred.get(key(tenantId, subjectId)) ?? [])];

  return {
    async refresh(request: RefreshRequest): Promise<RefreshResult> {
      if (!enabled) return { status: 'disabled', preferences: [...request.declared], failures: [] };
      if (!request.consent.granted || !request.consent.ref) return { status: 'no_consent', preferences: [...request.declared], failures: [] };
      const failures: Array<RefreshResult['failures'][number]> = [];
      const found: Preference[] = [];
      for (const reference of request.sourceRefs) {
        const source = sources[reference.source];
        if (!source) { failures.push({ ref: reference.url, code: 'SOURCE_NOT_ALLOWED' }); continue; }
        const collected = await source.collect(reference.url);
        if (!collected.ok) { failures.push({ ref: reference.url, code: collected.code }); continue; }
        const candidate = infer(collected.text, collected.ref, request, now());
        if (candidate) found.push(candidate);
      }
      inferred.set(key(request.tenantId, request.subjectId), found);
      return { status: failures.length > 0 ? 'partial' : 'completed', preferences: preferences(request.tenantId, request.subjectId, request.declared), failures };
    },
    preferences,
    /** Revocation removes inferred profiles; declared preferences are never erased by it. */
    revoke(tenantId: string, subjectId: string) {
      inferred.delete(key(tenantId, subjectId));
    },
  };
}
