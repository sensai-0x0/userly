import { currentSnapshot, evaluateGate, draftTypes, type Workspace, type DraftKind } from './workspace';

const actionPlan: Record<DraftKind, string[]> = {
  survey: [
    'Describe the last time you attempted this journey. What were you trying to accomplish?',
    'What did you do first?',
    'What alternatives did you consider?',
    'What, if anything, made the task more difficult?',
    'Use consented responses and report the sample, missingness and limitations separately.',
  ],
  pmf: [
    'Define what observed behaviour would support and challenge the hypothesis.',
    'Compare frequency, severity and existing alternatives. Keep intent and observed behaviour separate.',
    'Obtain approval for the experiment and its decision criteria before launch.',
  ],
  usability: [
    'Draft a neutral task prompt for the selected journey.',
    'Plan completion, errors, task time and qualitative observations.',
    'Record automated accessibility coverage and manual accessibility observations separately.',
    'Confirm environment, protocol and consent before any participant session.',
  ],
  decision: [
    'Record the alternatives and what evidence would change the decision.',
    'Link the recommendation to supporting observations, limitations and affected code.',
    'Recommendation status: pending research evidence and human review.',
  ],
  issue: [
    'Describe the observed problem once evidence exists.',
    'Record scope and the affected component, then agree measurable acceptance criteria.',
    'Plan a retest with a named journey and an evidence reference.',
  ],
  live: [
    'Define event purpose, properties and a minimal retention policy.',
    'Obtain scoped approval for collection and instrumentation.',
    'Record a baseline and review event quality before comparing outcomes. Replay stays off.',
  ],
};

export function renderDraft(state: Workspace, kind: DraftKind) {
  const { title, gate } = draftTypes[kind];
  const snapshot = currentSnapshot(state);
  const evidence = 'No approved participant evidence is registered in this workspace.';
  const blockers = evaluateGate(state, gate, 'execute').reasons;
  return [
    `# ${title}`, '', 'Status: draft for human review', '',
    `- Product: ${state.brief.product || 'Unknown'}`,
    `- Decision: ${state.brief.decision || 'Unknown'}`,
    `- Journey: ${state.journey || 'Unknown'}`,
    `- Hypothesis: ${state.brief.hypotheses?.join('; ') || 'Unknown'}`,
    `- Source revision: ${snapshot ? `${snapshot.repository}@${snapshot.commit} (${snapshot.source === 'fixture' ? 'synthetic fixture' : 'public repository metadata'})` : 'Unknown'}`,
    `- Proposed component link: ${state.linkedPath || 'Unmapped'}`, '',
    '## Plan', '', ...actionPlan[kind].map((item) => `- ${item}`), '',
    '## Evidence and open decisions', '', `- ${evidence}`, ...blockers.map((item) => `- ${item}`), '',
  ].join('\n');
}

export function downloadText(name: string, content: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
