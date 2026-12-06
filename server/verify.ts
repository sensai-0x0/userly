// Domain checks for workflow commands: provenance, review binding, consent and evidence counts.
// Read-only over the project; callers own any state change.
import type { Artifact, ArtifactData, ArtifactKind, PhaseId, Project } from '../src/workflow/contracts.ts';
import { hold } from './errors.ts';

export function evidenceRefs(artifact: Artifact): string[] {
  if (artifact.kind === 'survey_readout') return (artifact.data as ArtifactData<'survey_readout'>).consentRefs;
  if (artifact.kind === 'usability_readout') return (artifact.data as ArtifactData<'usability_readout'>).consentRefs;
  return [];
}

export function usable(project: Project, artifact: Artifact, now: string, seen = new Set<string>()): void {
  if (seen.has(artifact.id)) return;
  seen.add(artifact.id);
  if (artifact.supersededBy !== undefined) hold('STALE_PROVENANCE', 'An upstream artifact has been superseded.');
  for (const id of evidenceRefs(artifact)) {
    const record = project.consents.find((item) => item.id === id);
    if (!record || record.revoked || Date.parse(record.expiresAt) <= Date.parse(now)) {
      hold('CONSENT_REQUIRED', 'A current consent record is required for each evidence reference.');
    }
  }
  for (const id of artifact.inputs) {
    const source = project.artifacts.find((item) => item.id === id);
    if (!source) hold('PROVENANCE_INVALID', 'An upstream artifact reference cannot be resolved.');
    usable(project, source, now, seen);
  }
}

export function latest(project: Project, kind: ArtifactKind): Artifact | undefined {
  return project.artifacts.findLast((item) => item.kind === kind && item.supersededBy === undefined);
}

export function reviewed(project: Project, kind: ArtifactKind, now: string): Artifact {
  const artifact = latest(project, kind);
  if (!artifact?.review || artifact.review.digest !== artifact.digest) {
    hold('MISSING_HANDOFF', 'A reviewed ' + kind + ' artifact is required.', [kind]);
  }
  usable(project, artifact, now);
  return artifact;
}

function internalLink(project: Project, kind: ArtifactKind, id: string, inputs: Set<string>) {
  const artifact = latest(project, kind);
  if (artifact?.id !== id) hold('PROVENANCE_INVALID', 'Expected the current ' + kind + ' artifact.');
  inputs.add(id);
}

export function verifyData(
  project: Project, kind: ArtifactKind, data: unknown, inputs: Set<string>, phase: PhaseId, now: string,
) {
  switch (kind) {
    case 'survey_instrument': {
      const input = data as ArtifactData<'survey_instrument'>;
      if (Date.parse(input.retentionUntil) <= Date.parse(now)) hold('RETENTION_EXPIRED', 'The consent and retention plan must be current.');
      if (new Set(input.questions.map((question) => question.id)).size !== input.questions.length ||
          input.questions.some((question) => (question.response === 'single_choice' || question.response === 'multiple_choice') && new Set(question.options).size < 2)) {
        hold('INSTRUMENT_INVALID', 'Question IDs must be unique and choice questions need distinct options.');
      }
      break;
    }
    case 'survey_readout':
    case 'usability_readout': {
      const input = data as ArtifactData<'survey_readout'> | ArtifactData<'usability_readout'>;
      const protocolKind = kind === 'survey_readout' ? 'survey_instrument' : 'usability_protocol';
      internalLink(project, protocolKind, input.protocolId, inputs);
      const approved = reviewed(project, protocolKind, now);
      const protocol = approved.data as ArtifactData<typeof protocolKind>;
      if (input.valid === 0 || input.valid > input.total || new Set(input.consentRefs).size !== input.valid ||
          input.consentRefs.length !== input.valid) {
        hold('EVIDENCE_COUNTS_INVALID', 'Provide a nonzero eligible sample and exactly one distinct consent reference per usable response or session.');
      }
      if (Date.parse(protocol.retentionUntil) <= Date.parse(now) || input.consentRefs.some((id) => {
        const consent = project.consents.find((item) => item.id === id);
        return !consent || consent.phase !== phase || consent.protocolId !== input.protocolId ||
          consent.revoked || Date.parse(consent.expiresAt) <= Date.parse(now);
      })) hold('CONSENT_REQUIRED', 'Each usable response or session requires current consent for the approved protocol.');
      if ('studyId' in input && (input.studyId !== (protocol as ArtifactData<'survey_instrument'>).studyId ||
          input.missing !== input.total - input.valid)) hold('EVIDENCE_COUNTS_INVALID', 'Survey counts must reconcile against the approved study.');
      if ('buildId' in input) {
        if (input.completed > input.valid || input.buildId !== (protocol as ArtifactData<'usability_protocol'>).buildId) {
          hold('EVIDENCE_COUNTS_INVALID', 'Usability counts and build must match the approved protocol.');
        }
        internalLink(project, 'build_receipt', input.buildId, inputs);
      }
      break;
    }
    case 'pmf_readout': {
      const input = data as ArtifactData<'pmf_readout'>;
      const sample = reviewed(project, 'survey_readout', now).data as ArtifactData<'survey_readout'>;
      internalLink(project, 'survey_readout', input.surveyReadoutId, inputs);
      internalLink(project, 'pmf_experiment', input.hypothesisId, inputs);
      if (input.denominator === 0 || input.denominator > sample.valid || input.observed === null) {
        hold('EVIDENCE_COUNTS_INVALID', 'An observed signal must cite a nonzero denominator within the reviewed sample.');
      }
      break;
    }
    case 'prototype': {
      const input = data as ArtifactData<'prototype'>;
      internalLink(project, 'design_brief', input.briefId, inputs);
      const brief = latest(project, 'design_brief')?.data as ArtifactData<'design_brief'>;
      if (!input.resolvedRequirements.every((id) => brief.requirementIds.includes(id))) {
        hold('PROVENANCE_INVALID', 'Prototype requirements must be traceable to the current design brief.');
      }
      break;
    }
    case 'development_handoff': {
      const input = data as ArtifactData<'development_handoff'>;
      internalLink(project, 'prototype', input.prototypeId, inputs);
      internalLink(project, 'snapshot', input.affectedCode.contextId, inputs);
      break;
    }
    case 'build_receipt':
      internalLink(project, 'development_handoff', (data as ArtifactData<'build_receipt'>).handoffId, inputs);
      break;
    case 'usability_protocol': {
      const input = data as ArtifactData<'usability_protocol'>;
      internalLink(project, 'build_receipt', input.buildId, inputs);
      if (Date.parse(input.retentionUntil) <= Date.parse(now)) hold('RETENTION_EXPIRED', 'The consent and retention plan must be current.');
      break;
    }
    case 'ux_report': {
      for (const finding of (data as ArtifactData<'ux_report'>).findings) {
        for (const id of finding.evidenceRefs) {
          const artifact = project.artifacts.find((item) => item.id === id);
          if (!artifact || !['survey_readout','pmf_readout','usability_readout'].includes(artifact.kind) ||
              !artifact.review || artifact.review.digest !== artifact.digest) {
            hold('PROVENANCE_INVALID', 'Each finding needs reviewed research evidence from this project.');
          }
          usable(project, artifact, now);
          inputs.add(id);
        }
      }
      break;
    }
    case 'followup_draft': {
      const input = data as ArtifactData<'followup_draft'>;
      internalLink(project, 'ux_report', input.reportId, inputs);
      internalLink(project, 'snapshot', input.affectedCode.contextId, inputs);
      break;
    }
    case 'deployment_plan': {
      const input = data as ArtifactData<'deployment_plan'>;
      internalLink(project, 'build_receipt', input.buildId, inputs);
      internalLink(project, 'followup_draft', input.handoffId, inputs);
      if (new Set(input.readinessChecks).size !== input.readinessChecks.length) {
        hold('DEPLOYMENT_CHECKS_INVALID', 'Use unique names for deployment readiness checks.');
      }
      break;
    }
    case 'deployment_receipt': {
      const input = data as ArtifactData<'deployment_receipt'>;
      const planArtifact = reviewed(project, 'deployment_plan', now);
      const plan = planArtifact.data as ArtifactData<'deployment_plan'>;
      const build = reviewed(project, 'build_receipt', now).data as ArtifactData<'build_receipt'>;
      internalLink(project, 'deployment_plan', input.planId, inputs);
      internalLink(project, 'build_receipt', plan.buildId, inputs);
      if (input.environment !== plan.environment || input.commit !== build.commit ||
          Date.parse(input.observedAt) > Date.parse(now) || Date.parse(input.observedAt) < Date.parse(planArtifact.review!.at)) {
        hold('DEPLOYMENT_MISMATCH', 'Record the approved environment and build, observed between approval and the current time.');
      }
      if (new Set(input.verification.map(({ check }) => check)).size !== input.verification.length) {
        hold('DEPLOYMENT_CHECKS_INVALID', 'Record at most one outcome per readiness check.');
      }
      break;
    }
    case 'live_plan':
      internalLink(project, 'ux_report', (data as ArtifactData<'live_plan'>).reportId, inputs);
      break;
  }
}

export function verifyReview(project: Project, artifact: Artifact, now: string) {
  usable(project, artifact, now);
  if (artifact.kind === 'pmf_experiment' && (artifact.data as ArtifactData<'pmf_experiment'>).measure.threshold === null) {
    hold('THRESHOLD_UNSET', 'Agree a consequential threshold before approving the experiment plan.');
  }
  if (artifact.kind === 'build_receipt') {
    const checks = (artifact.data as ArtifactData<'build_receipt'>).verification;
    if (checks.some((item) => item.outcome === 'fail') || !checks.some((item) => item.outcome === 'pass')) {
      hold('BUILD_UNVERIFIED', 'Resolve failed checks and provide at least one observed passing check.');
    }
  }
  if (artifact.kind === 'deployment_receipt') {
    const checks = (artifact.data as ArtifactData<'deployment_receipt'>).verification;
    const plan = reviewed(project, 'deployment_plan', now).data as ArtifactData<'deployment_plan'>;
    if (checks.some(({ outcome }) => outcome === 'fail') ||
        !plan.readinessChecks.every((name) => checks.some(({ check, outcome }) => check === name && outcome === 'pass'))) {
      hold('DEPLOYMENT_UNVERIFIED', 'Record a passing result for every approved readiness check and resolve failures.');
    }
  }
  if (artifact.kind === 'survey_instrument' || artifact.kind === 'usability_protocol') {
    const protocol = artifact.data as ArtifactData<'survey_instrument'> | ArtifactData<'usability_protocol'>;
    if (Date.parse(protocol.retentionUntil) <= Date.parse(now)) hold('RETENTION_EXPIRED', 'The consent and retention plan must be current.');
  }
}
