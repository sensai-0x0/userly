import assert from 'node:assert/strict';
import test from 'node:test';
import { type Principal } from '../server/auth.ts';
import { WorkflowRunner, type ProjectView } from '../server/runner.ts';
import { MemoryStore } from '../server/store.ts';
import { type Artifact, type Command, type PhaseId, projectSchema, storedProjectSchema } from '../src/workflow/contracts.ts';

const now = '2026-01-01T00:00:00.000Z';
const expiry = '2026-02-01T00:00:00.000Z';
const projectId = 'lifecycle-fixture';
const author: Principal = { id: 'fixture-author', role: 'author', projects: [projectId], tokenSha256: 'a'.repeat(64) };
const reviewer: Principal = { id: 'fixture-reviewer', role: 'reviewer', projects: [projectId], tokenSha256: 'b'.repeat(64) };
const intentData = {
  problem: 'Synthetic checkout task', decision: 'Choose a checkout flow', audience: ['Fixture audience'],
  journey: 'Fixture checkout', questions: ['Where is the synthetic task unclear?'], constraints: [],
};

function commandAt(view: ProjectView, phase: PhaseId, action: string, data: unknown): Command {
  return { key: `command-${view.project.revision + 1}`, expectedRevision: view.project.revision, phase, action, data, inputs: [] };
}

test('moves a scoped fixture from ideation through verified deployment and propagates client edits', async () => {
  const runner = new WorkflowRunner(new MemoryStore(), () => now);
  let view = await runner.createProject(author, { id: projectId, name: 'Synthetic lifecycle', mode: 'fixture' });
  async function run(phase: PhaseId, action: string, data: unknown, actor = author) {
    const result = await runner.execute(actor, projectId, commandAt(view, phase, action, data));
    view = result;
    assert.ok(projectSchema.safeParse(view.project).success);
    return result;
  }
  async function write(phase: PhaseId, action: string, data: unknown) {
    const result = await run(phase, action, data);
    const artifact = view.project.artifacts.find(({ id }) => id === result.entry.outcome.artifactId);
    assert.ok(artifact);
    return artifact;
  }
  function approve(artifact: Artifact, action: string) {
    return run(artifact.phase, action, { artifactId: artifact.id, digest: artifact.digest, rationale: 'Independent fixture review' }, reviewer);
  }
  function consent(artifact: Artifact, id: string) {
    return run(artifact.phase, 'record_consent', { id, protocolId: artifact.id, authorityRef: 'synthetic-consent', expiresAt: expiry }, reviewer);
  }

  const intent = await write('ideation', 'draft_research_intent', intentData);
  await approve(intent, 'agree_research_direction');
  const commit = 'a'.repeat(40);
  const snapshot = await write('context', 'record_snapshot', {
    repository: 'example/fixture', commit, journey: intentData.journey, objective: intentData.decision,
    scopeRef: 'fixture-scope', coverage: 'reviewed', gaps: [],
  });
  await approve(snapshot, 'review_snapshot');
  const experiment = await write('pmf', 'draft_experiment', {
    hypothesis: 'Fixture participants complete the task', alternatives: ['Alternate flow'],
    measure: { name: 'Completion', measure: 'Fixture count', baseline: null, threshold: 1, direction: 'at_least' },
    method: 'Review fixture responses', evidenceStrategy: 'Count eligible responses', decisionIfUnsupported: 'Revisit the flow',
  });
  await approve(experiment, 'approve_experiment_plan');
  const instrument = await write('survey', 'draft_instrument', {
    studyId: 'survey-study', decision: intentData.decision, segments: intentData.audience,
    questions: [{ id: 'question-1', wording: 'How did you complete the task?', objective: 'Task understanding', response: 'open', options: [] }],
    sampling: { method: 'Synthetic sample', planned: 1, limitations: ['Fixture only'] },
    consentPolicyRef: 'fixture-policy', retentionUntil: expiry,
  });
  await approve(instrument, 'approve_collection_protocol');
  await consent(instrument, 'survey-consent');
  const finding = { id: 'fixture-finding', observation: 'Synthetic observation', interpretation: 'Synthetic interpretation', confidence: 'low' };
  const surveyData = {
    protocolId: instrument.id, studyId: 'survey-study', sourceRef: 'E1', total: 1, valid: 1, missing: 0,
    consentRefs: ['survey-consent'], limitations: ['Fixture only'], findings: [finding],
  };
  const missingSource = await runner.assess(author, projectId, commandAt(view, 'survey', 'record_survey_readout', surveyData));
  assert.equal(missingSource.status, 'HOLD');
  assert.deepEqual(missingSource.reasons, ['EVIDENCE_SOURCE_MISSING']);
  assert.deepEqual(missingSource.missing, ['E1']);
  await run('survey', 'register_evidence', {
    id: 'E1', kind: 'survey', source: 'survey:fixture:survey', summary: 'Synthetic survey outcomes', confidence: 'low',
  });
  const survey = await write('survey', 'record_survey_readout', surveyData);
  await approve(survey, 'review_survey');
  const pmf = await write('pmf', 'record_pmf_readout', {
    hypothesisId: experiment.id, surveyReadoutId: survey.id, observed: 1, denominator: 1,
    limitations: ['Fixture only'], interpretation: 'Synthetic signal',
  });
  await approve(pmf, 'review_pmf_signals');
  const brief = await write('design', 'draft_design_brief', {
    decision: intentData.decision, journey: intentData.journey, needs: ['Clear task'], alternatives: ['Alternate flow'],
    accessibility: ['Keyboard access'], requirementIds: ['fixture-requirement'], evidenceGaps: [],
  });
  const prototype = await write('design', 'record_prototype', {
    briefId: brief.id, ref: 'https://example.test/prototype', revision: 'draft one', taskFlows: ['Checkout'],
    resolvedRequirements: ['fixture-requirement'], limitations: ['Fixture only'],
  });
  await approve(prototype, 'approve_prototype');
  const affectedCode = { contextId: snapshot.id, paths: ['checkout.ts'] };
  const handoff = await write('development', 'draft_development_handoff', {
    prototypeId: prototype.id, affectedCode, acceptance: ['Fixture check'], dependencies: [], risks: ['Fixture risk'], retest: 'Rerun fixture',
  });
  const verification = [{ check: 'Checkout smoke', outcome: 'pass', evidenceRef: 'E2' }];
  await run('development', 'register_evidence', {
    id: 'E2', kind: 'doc', source: 'doc:fixture:checkout-test', summary: 'Synthetic test result', confidence: 'high',
  });
  const build = await write('development', 'record_build', {
    handoffId: handoff.id, commit, environment: 'test', changedPaths: affectedCode.paths, verification,
  });
  await approve(build, 'verify_build');
  const protocol = await write('usability', 'draft_usability_protocol', {
    buildId: build.id, decision: intentData.decision, hypothesis: 'Fixture task works', journey: intentData.journey,
    tasks: ['Complete synthetic checkout'], successCriteria: ['Finish task'], consentPolicyRef: 'fixture-policy',
    retentionUntil: expiry, accessibilityPlan: ['Check keyboard access'],
  });
  await approve(protocol, 'approve_session_protocol');
  await consent(protocol, 'usability-consent');
  await run('usability', 'register_evidence', {
    id: 'E3', kind: 'observation', source: 'observation:fixture:usability', summary: 'Synthetic usability outcomes', confidence: 'low',
  });
  const usability = await write('usability', 'record_usability_readout', {
    protocolId: protocol.id, buildId: build.id, sourceRef: 'E3', total: 1, valid: 1, completed: 1,
    consentRefs: ['usability-consent'], limitations: ['Fixture only'], findings: [finding],
    automatedAccessibility: 'pass', manualCoverage: ['Keyboard'],
  });
  await approve(usability, 'review_usability');
  await assert.rejects(write('synthesis', 'draft_ux_report', {
    decision: intentData.decision, findings: [{ ...finding, evidenceRefs: ['E2'] }],
    limitations: ['Fixture only'], recommendations: ['Retest synthetic checkout'],
  }), { code: 'PROVENANCE_INVALID' });
  const report = await write('synthesis', 'draft_ux_report', {
    decision: intentData.decision, findings: [{ ...finding, evidenceRefs: ['E1', pmf.id, 'E3', usability.id] }],
    limitations: ['Fixture only'], recommendations: ['Retest synthetic checkout'],
  });
  assert.ok(report.inputs.includes(survey.id));
  assert.ok(report.inputs.includes(usability.id));
  await approve(report, 'review_ux_report');
  const withdrawal = await runner.assess(reviewer, projectId, commandAt(view, 'survey', 'withdraw_consent', {
    consentId: 'survey-consent', rationale: 'Withdraw synthetic consent',
  }));
  assert.equal(withdrawal.status, 'PASS');
  assert.ok(withdrawal.impact.supersededArtifactIds.includes(report.id));
  const followup = await write('synthesis', 'draft_followup', {
    reportId: report.id, action: 'Prepare fixture release', affectedCode, acceptance: ['Fixture check'], retest: 'Rerun fixture',
  });
  await approve(followup, 'review_followup');
  const plan = await write('deployment', 'draft_deployment_plan', {
    buildId: build.id, handoffId: followup.id, environment: 'test', readinessChecks: ['Checkout smoke'], rollback: 'Restore fixture build',
  });
  await approve(plan, 'approve_deployment_plan');
  const receiptData = { planId: plan.id, commit, environment: 'test', url: 'https://example.test', observedAt: now,
    verification: verification.map((check) => ({ ...check, evidenceRef: 'E4' })),
  };
  await assert.rejects(write('deployment', 'record_deployment_receipt', { ...receiptData, verification }), { code: 'EVIDENCE_SCOPE_DENIED' });
  await run('deployment', 'register_evidence', {
    id: 'E4', kind: 'doc', source: 'doc:fixture:release-test', summary: 'Synthetic deployment check', confidence: 'high',
  });
  await assert.rejects(runner.execute(author, projectId, commandAt(view, 'deployment', 'record_deployment_receipt', {
    ...receiptData, commit: 'b'.repeat(40),
  })), { code: 'DEPLOYMENT_MISMATCH' });
  const receipt = await write('deployment', 'record_deployment_receipt', receiptData);
  await approve(receipt, 'verify_deployment');
  const live = await write('live', 'draft_event_plan', {
    reportId: report.id, purpose: 'Fixture measurement', eventNames: ['fixture-event'], allowedProperties: [],
    retentionDays: 1, baseline: null, replay: false,
  });
  await approve(live, 'review_event_plan');
  assert.deepEqual(view.phases.map(({ status }) => status), [...Array(9).fill('complete'), 'blocked']);
  await assert.rejects(runner.execute(reviewer, projectId, commandAt(view, 'live', 'start_live_capture', {})), { code: 'EXTERNAL_ACTION_BLOCKED' });

  const receiptEdit = commandAt(view, 'deployment', 'revise_artifact', {
    artifactId: receipt.id, digest: receipt.digest, rationale: 'Fixture URL changed',
    replacement: { ...receiptData, url: 'https://revised.example.test' },
  });
  const receiptImpact = await runner.assess(author, projectId, receiptEdit);
  assert.deepEqual(receiptImpact.impact, { stalePhases: ['deployment', 'live'], supersededArtifactIds: [receipt.id, live.id] });
  assert.equal((await runner.getProject(author, projectId)).project.revision, receiptEdit.expectedRevision);
  view = await runner.execute(author, projectId, receiptEdit);
  assert.equal(view.project.phases.deployment.state, 'receipt_recorded');
  assert.equal(view.project.phases.design.state, 'accepted');
  assert.ok(view.project.phases.deployment.artifactIds.includes(plan.id));
  assert.equal(view.project.artifacts.at(-1)?.review, undefined);
  assert.equal(view.project.artifacts.at(-1)?.revises, receipt.id);
  assert.equal(view.project.artifacts.find(({ id }) => id === receipt.id)?.review?.actor, reviewer.id);
  await assert.rejects(approve(receipt, 'verify_deployment'), { code: 'REVIEW_STALE' });
  assert.equal((await runner.execute(author, projectId, receiptEdit)).replayed, true);

  const intentEdit = commandAt(view, 'ideation', 'revise_artifact', {
    artifactId: intent.id, digest: intent.digest, rationale: 'Client changed the target segment',
    replacement: { ...intentData, audience: ['Revised fixture audience'] },
  });
  const intentImpact = await runner.assess(author, projectId, intentEdit);
  assert.deepEqual(intentImpact.impact.stalePhases, ['ideation', 'context', 'survey', 'pmf', 'design', 'development', 'usability', 'synthesis', 'deployment']);
  const changed = await runner.execute(author, projectId, intentEdit);
  assert.equal(changed.project.phases.ideation.state, 'intent_drafted');
  assert.equal(changed.project.phases.survey.state, 'planning');
  assert.equal(changed.project.phases.deployment.state, 'planning');
  assert.deepEqual(changed.entry.outcome.supersededArtifactIds, intentImpact.impact.supersededArtifactIds);
  assert.equal(changed.project.artifacts.filter(({ supersededBy }) => supersededBy === undefined).length, 1);
});

test('loads workflow-2 projects with original state and explicit initial states for the added phases', async () => {
  const runner = new WorkflowRunner(new MemoryStore(), () => now);
  const { project } = await runner.createProject(author, { id: projectId, name: 'Legacy fixture', mode: 'fixture' });
  const { policyVersion: _version, phases, ...rest } = project;
  const { ideation: _ideation, deployment: _deployment, ...legacyPhases } = phases;
  const previous = { ...rest, phases: { ...legacyPhases, context: { state: 'baselined', artifactIds: [] } } };
  const migrated = storedProjectSchema.parse(previous);
  assert.equal(migrated.policyVersion, 'workflow-3');
  assert.deepEqual(migrated.phases.context, previous.phases.context);
  assert.deepEqual(migrated.phases.ideation, { state: 'idea', artifactIds: [] });
  assert.deepEqual(migrated.phases.deployment, { state: 'planning', artifactIds: [] });
  assert.equal(storedProjectSchema.safeParse({ ...previous, policyVersion: 'workflow-4' }).success, false);
});
