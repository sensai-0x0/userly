// Product Impact read model for the HTTP transport (BE-H07, H08). The trace itself is derived in
// src/workflow/impact-derive.ts; this adds per-step artifact lineage from the existing read model so a
// client can open each artifact from its trace node without a second contract.
import type { z } from 'zod';
import type { Project } from '../src/workflow/contracts.ts';
import type { impactStepResponse } from '../src/workflow/http-contracts.ts';
import type { ImpactTrace, TraceStep } from '../src/workflow/impact.ts';
import { apiPrefix } from '../src/workflow/http-contracts.ts';
import { inspectLineage } from './read-model.ts';

export function impactStepDetail(project: Project, trace: ImpactTrace, step: TraceStep): z.output<typeof impactStepResponse> {
  const node = trace.nodes.find((item) => item.step === step)!;
  return {
    contractVersion: trace.contractVersion, projectId: trace.projectId, revision: trace.revision,
    evaluatedAt: trace.evaluatedAt, role: trace.role, node,
    lineage: node.artifacts.map(({ id }) => {
      const { inputs, dependents, unresolvedInputs } = inspectLineage(project, id);
      return {
        artifactId: id, href: apiPrefix + '/projects/' + project.id + '/artifacts/' + id,
        inputs, dependents, unresolvedInputs,
      };
    }),
  };
}
