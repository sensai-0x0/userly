// Deterministic Product Impact scenarios for frontend handover (BE-H10). Each scenario is produced by
// running real commands through the runner and gate over an in-memory store at a fixed clock, so a
// fixture can only show a state the workflow can actually reach. Synthetic data only.
import type { Artifact, Command, PhaseId, Project } from '../src/workflow/contracts.ts';
import type { Principal } from './auth.ts';
import { WorkflowRunner, type ProjectView } from './runner.ts';
import { MemoryStore } from './store.ts';

export const fixtureClock = '2026-01-01T00:00:00.000Z';
const expiry = '2026-02-01T00:00:00.000Z';
export const fixtureProjectId = 'impact-fixture';
export const fixtureAuthor: Principal = { id: 'fixture-author', role: 'author', projects: [fixtureProjectId], tokenSha256: 'a'.repeat(64) };
export const fixtureReviewer: Principal = { id: 'fixture-reviewer', role: 'reviewer', projects: [fixtureProjectId], tokenSha256: 'b'.repeat(64) };

export const scenarioNames = [
  'empty', 'intent-drafted', 'evidence-partial', 'decision-reviewed', 'delivered', 'intent-revised', 'assumption-contradicted',
] as const;
export type ScenarioName = (typeof scenarioNames)[number];

export interface Scenario {
  readonly name: ScenarioName;
  readonly description: string;
  readonly project: Project;
}

const intent = {
  problem: 'Synthetic checkout task', decision: 'Choose a checkout flow', audience: ['Fixture audience'],
  journey: 'Fixture checkout', questions: ['Where is the synthetic task unclear?'], constraints: [],
};
const commit = 'a'.repeat(40);
const finding = { id: 'fixture-finding', observation: 'Synthetic observation', interpretation: 'Synthetic interpretation', confidence: 'low' };

/** Drives one synthetic project through the workflow, one command at a time. */
class Driver {
  readonly runner = new WorkflowRunner(new MemoryStore(), () => fixtureClock);
  view!: ProjectView;

  async create() {
    this.view = await this.runner.createProject(fixtureAuthor, { id: fixtureProjectId, name: 'Synthetic checkout', mode: 'fixture' });
  }

  async run(phase: PhaseId, action: string, data: unknown, actor = fixtureAuthor) {
    const command: Command = {
      key: 'impact-' + (this.view.project.revision + 1), expectedRevision: this.view.project.revision,
      phase, action, data, inputs: [],
    };
    const result = await this.runner.execute(actor, fixtureProjectId, command);
    this.view = result;
    return result;
  }

  async write(phase: PhaseId, action: string, data: unknown): Promise<Artifact> {
    const result = await this.run(phase, action, data);
    return this.view.project.artifacts.find(({ id }) => id === result.entry.outcome.artifactId)!;
  }

  approve(artifact: Artifact, action: string) {
    return this.run(artifact.phase, action, { artifactId: artifact.id, digest: artifact.digest, rationale: 'Independent fixture review' }, fixtureReviewer);
  }

  consent(artifact: Artifact, id: string) {
    return this.run(artifact.phase, 'record_consent', { id, protocolId: artifact.id, authorityRef: 'synthetic-consent', expiresAt: expiry }, fixtureReviewer);
  }

  snapshot(): Project {
    return structuredClone(this.view.project);
  }
}

/** Build every scenario in order. Deterministic: same code, same output. */
export async function buildScenarios(): Promise<Scenario[]> {
  const scenarios: Scenario[] = [];
  const take = (name: ScenarioName, description: string, driver: Driver) =>
    scenarios.push({ name, description, project: driver.snapshot() });
  const d = new Driver();
  await d.create();
  take('empty', 'A new fixture project with no artifacts.', d);

  const intentArtifact = await d.write('ideation', 'draft_research_intent', intent);
  take('intent-drafted', 'The product intent is drafted and awaits independent review.', d);
  await d.approve(intentArtifact, 'agree_research_direction');

  const snapshot = await d.write('context', 'record_snapshot', {
    repository: 'example/fixture', commit, journey: intent.journey, objective: intent.decision,
    scopeRef: 'fixture-scope', coverage: 'reviewed', gaps: [],
  });
  await d.approve(snapshot, 'review_snapshot');
  const experiment = await approvedExperiment(d);
  const survey = await reviewedSurvey(d);
  const pmf = await pmfReadout(d, experiment, survey, 1);
  take('evidence-partial', 'Survey and PMF evidence are recorded. The PMF readout awaits review, and usability research has not started.', d);
  await d.approve(pmf, 'review_pmf_signals');

  const brief = await d.write('design', 'draft_design_brief', {
    decision: intent.decision, journey: intent.journey, needs: ['Clear task'], alternatives: ['Alternate flow'],
    accessibility: ['Keyboard access'], requirementIds: ['fixture-requirement'], evidenceGaps: [],
  });
  const prototype = await d.write('design', 'record_prototype', {
    briefId: brief.id, ref: 'https://example.test/prototype', revision: 'draft one', taskFlows: ['Checkout'],
    resolvedRequirements: ['fixture-requirement'], limitations: ['Fixture only'],
  });
  await d.approve(prototype, 'approve_prototype');
  const affectedCode = { contextId: snapshot.id, paths: ['checkout.ts'] };
  const handoff = await d.write('development', 'draft_development_handoff', {
    prototypeId: prototype.id, affectedCode, acceptance: ['Fixture check'], dependencies: [], risks: ['Fixture risk'], retest: 'Rerun fixture',
  });
  await d.run('development', 'register_evidence', {
    id: 'E2', kind: 'doc', source: 'doc:fixture:checkout-test', summary: 'Synthetic test result', confidence: 'high',
  });
  const build = await d.write('development', 'record_build', {
    handoffId: handoff.id, commit, environment: 'test', changedPaths: affectedCode.paths,
    verification: [{ check: 'Checkout smoke', outcome: 'pass', evidenceRef: 'E2' }],
  });
  await d.approve(build, 'verify_build');
  const protocol = await d.write('usability', 'draft_usability_protocol', {
    buildId: build.id, decision: intent.decision, hypothesis: 'Fixture task works', journey: intent.journey,
    tasks: ['Complete synthetic checkout'], successCriteria: ['Finish task'], consentPolicyRef: 'fixture-policy',
    retentionUntil: expiry, accessibilityPlan: ['Check keyboard access'],
  });
  await d.approve(protocol, 'approve_session_protocol');
  await d.consent(protocol, 'usability-consent');
  await d.run('usability', 'register_evidence', {
    id: 'E3', kind: 'observation', source: 'observation:fixture:usability', summary: 'Synthetic usability outcomes', confidence: 'low',
  });
  const usability = await d.write('usability', 'record_usability_readout', {
    protocolId: protocol.id, buildId: build.id, sourceRef: 'E3', total: 1, valid: 1, completed: 1,
    consentRefs: ['usability-consent'], limitations: ['Fixture only'], findings: [finding],
    automatedAccessibility: 'pass', manualCoverage: ['Keyboard'],
  });
  await d.approve(usability, 'review_usability');
  const report = await d.write('synthesis', 'draft_ux_report', {
    decision: intent.decision, findings: [{ ...finding, evidenceRefs: ['E1', pmf.id, 'E3', usability.id] }],
    limitations: ['Fixture only'], recommendations: ['Retest synthetic checkout'],
  });
  await d.approve(report, 'review_ux_report');
  take('decision-reviewed', 'Evidence is reviewed and the decision report is approved. The follow-up change is next.', d);

  const followup = await d.write('synthesis', 'draft_followup', {
    reportId: report.id, action: 'Prepare fixture release', affectedCode, acceptance: ['Fixture check'], retest: 'Rerun fixture',
  });
  await d.approve(followup, 'review_followup');
  const plan = await d.write('deployment', 'draft_deployment_plan', {
    buildId: build.id, handoffId: followup.id, environment: 'test', readinessChecks: ['Release smoke'], rollback: 'Redeploy the previous fixture build',
  });
  await d.approve(plan, 'approve_deployment_plan');
  await d.run('deployment', 'register_evidence', {
    id: 'E4', kind: 'doc', source: 'doc:fixture:release-test', summary: 'Synthetic deployment check', confidence: 'high',
  });
  const receipt = await d.write('deployment', 'record_deployment_receipt', {
    planId: plan.id, commit, environment: 'test', url: 'https://example.test/release', observedAt: fixtureClock,
    verification: [{ check: 'Release smoke', outcome: 'pass', evidenceRef: 'E4' }],
  });
  await d.approve(receipt, 'verify_deployment');
  const live = await d.write('live', 'draft_event_plan', {
    reportId: report.id, purpose: 'Measure synthetic checkout completion', eventNames: ['checkout-complete'],
    allowedProperties: ['step'], retentionDays: 30, baseline: null, replay: false,
  });
  await d.approve(live, 'review_event_plan');
  take('delivered', 'The change is deployed and the measurement plan is reviewed. No analytics source is connected.', d);

  const current = d.view.project.artifacts.find(({ id }) => id === intentArtifact.id)!;
  await d.run('ideation', 'revise_artifact', {
    artifactId: current.id, digest: current.digest, rationale: 'The decision changed after the release.',
    replacement: { ...intent, decision: 'Choose a checkout flow for returning customers' },
  });
  take('intent-revised', 'The product intent was revised after delivery. Downstream work is stale.', d);

  const contradicted = new Driver();
  await contradicted.create();
  await contradicted.approve(await contradicted.write('ideation', 'draft_research_intent', intent), 'agree_research_direction');
  const hypothesis = await approvedExperiment(contradicted);
  const signal = await pmfReadout(contradicted, hypothesis, await reviewedSurvey(contradicted), 0);
  await contradicted.approve(signal, 'review_pmf_signals');
  take('assumption-contradicted', 'A reviewed PMF signal misses the experiment threshold, so the assumption is contradicted.', contradicted);
  return scenarios;
}

/** A reviewed experiment whose measure needs at least one completion. */
async function approvedExperiment(d: Driver): Promise<Artifact> {
  const experiment = await d.write('pmf', 'draft_experiment', {
    hypothesis: 'Fixture participants complete the task', alternatives: ['Alternate flow'],
    measure: { name: 'Completion', measure: 'Fixture count', baseline: null, threshold: 1, direction: 'at_least' },
    method: 'Review fixture responses', evidenceStrategy: 'Count eligible responses', decisionIfUnsupported: 'Revisit the flow',
  });
  await d.approve(experiment, 'approve_experiment_plan');
  return experiment;
}

/** Instrument, consent, synthetic evidence E1 and a reviewed survey readout. */
async function reviewedSurvey(d: Driver): Promise<Artifact> {
  const instrument = await d.write('survey', 'draft_instrument', {
    studyId: 'survey-study', decision: intent.decision, segments: intent.audience,
    questions: [{ id: 'question-1', wording: 'How did you complete the task?', objective: 'Task understanding', response: 'open', options: [] }],
    sampling: { method: 'Synthetic sample', planned: 1, limitations: ['Fixture only'] },
    consentPolicyRef: 'fixture-policy', retentionUntil: expiry,
  });
  await d.approve(instrument, 'approve_collection_protocol');
  await d.consent(instrument, 'survey-consent');
  await d.run('survey', 'register_evidence', {
    id: 'E1', kind: 'survey', source: 'survey:fixture:survey', summary: 'Synthetic survey outcomes', confidence: 'low',
  });
  const survey = await d.write('survey', 'record_survey_readout', {
    protocolId: instrument.id, studyId: 'survey-study', sourceRef: 'E1', total: 1, valid: 1, missing: 0,
    consentRefs: ['survey-consent'], limitations: ['Fixture only'], findings: [finding],
  });
  await d.approve(survey, 'review_survey');
  return survey;
}

function pmfReadout(d: Driver, experiment: Artifact, survey: Artifact, observed: number): Promise<Artifact> {
  return d.write('pmf', 'record_pmf_readout', {
    hypothesisId: experiment.id, surveyReadoutId: survey.id, observed, denominator: 1,
    limitations: ['Fixture only'], interpretation: 'Synthetic signal',
  });
}
