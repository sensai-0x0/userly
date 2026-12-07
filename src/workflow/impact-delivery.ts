// Engineering delivery records (BE-M10): the manual handoff, build and deployment artifacts with
// their commits, environments and verification outcomes, plus the pinned snapshot commit. Only what
// Userly records appears; no delivery tracker is connected.
import { z } from 'zod';
import { artifactKind, identifier, type ArtifactData } from './artifacts.ts';
import type { Artifact, Project } from './contracts.ts';
import { impactContractVersion } from './impact.ts';
import { isActive, isApproved } from './impact-records.ts';

const deliveryKinds = ['development_handoff', 'build_receipt', 'deployment_plan', 'deployment_receipt'] as const;
const verificationItem = z.strictObject({ check: z.string(), outcome: z.enum(['pass', 'fail', 'not_run']), evidenceRef: z.string() });

export const deliveryRecord = z.strictObject({
  id: identifier, kind: artifactKind, revision: z.number().int().min(0), reviewed: z.boolean(),
  commit: z.string().nullable(), environment: z.string().nullable(), url: z.string().nullable(),
  changedPaths: z.array(z.string()), verification: z.array(verificationItem),
});

export const deliveryResponse = z.strictObject({
  contractVersion: z.literal(impactContractVersion), projectId: identifier, revision: z.number().int().min(0),
  pinnedCommit: z.string().nullable(),
  records: z.array(deliveryRecord),
  /** External delivery trackers (GitHub, Linear, Jira) are deferred (BE-L04). */
  tracker: z.literal('NOT_CONNECTED'),
});

function recordOf(artifact: Artifact): z.output<typeof deliveryRecord> {
  const base = { id: artifact.id, kind: artifact.kind, revision: artifact.revision, reviewed: isApproved(artifact) };
  const empty = { commit: null, environment: null, url: null, changedPaths: [], verification: [] };
  switch (artifact.kind) {
    case 'development_handoff': {
      const data = artifact.data as ArtifactData<'development_handoff'>;
      return { ...base, ...empty, changedPaths: [...data.affectedCode.paths] };
    }
    case 'build_receipt': {
      const data = artifact.data as ArtifactData<'build_receipt'>;
      return { ...base, ...empty, commit: data.commit, environment: data.environment, changedPaths: [...data.changedPaths],
        verification: data.verification.map((item) => ({ ...item })) };
    }
    case 'deployment_plan': {
      const data = artifact.data as ArtifactData<'deployment_plan'>;
      return { ...base, ...empty, environment: data.environment };
    }
    default: {
      const data = artifact.data as ArtifactData<'deployment_receipt'>;
      return { ...base, ...empty, commit: data.commit, environment: data.environment, url: data.url,
        verification: data.verification.map((item) => ({ ...item })) };
    }
  }
}

export function deliveryRecords(project: Project): z.output<typeof deliveryResponse> {
  const kinds: readonly string[] = deliveryKinds;
  const snapshot = project.artifacts.filter((item) => item.kind === 'snapshot' && isActive(item)).at(-1);
  return {
    contractVersion: impactContractVersion, projectId: project.id, revision: project.revision,
    pinnedCommit: snapshot ? (snapshot.data as ArtifactData<'snapshot'>).commit : null,
    records: project.artifacts.filter((item) => isActive(item) && kinds.includes(item.kind)).map(recordOf),
    tracker: 'NOT_CONNECTED',
  };
}
