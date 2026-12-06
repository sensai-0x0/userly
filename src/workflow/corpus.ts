// The development document corpus: derived documents, the workflow artifacts they summarise,
// and the workbench tool that edits each artifact. Token figures are planning estimates only.
import { artifactKinds, type ArtifactKind } from './artifacts.ts';

/** Workbench tools in their canonical order of use. */
export const tools = [
  'intake', 'repository', 'survey', 'pmf', 'design', 'build', 'usability', 'synthesis', 'release', 'live',
] as const;
export type Tool = (typeof tools)[number];

export const toolLabels: Record<Tool, string> = {
  intake: 'Research intake', repository: 'Repository snapshot', survey: 'Survey builder', pmf: 'PMF experiment',
  design: 'Design brief and prototype', build: 'Build handoff', usability: 'Usability study',
  synthesis: 'Research synthesis', release: 'Release', live: 'Live UX plan',
};

interface ArtifactProfile {
  readonly label: string;
  readonly tool: Tool;
  /** Estimated tokens to rewrite this artifact with its direct inputs passed by reference. */
  readonly tokens: number;
}

export const artifactProfiles: Record<ArtifactKind, ArtifactProfile> = {
  research_intent: { label: 'research intent', tool: 'intake', tokens: 900 },
  snapshot: { label: 'repository snapshot', tool: 'repository', tokens: 700 },
  survey_instrument: { label: 'survey questions', tool: 'survey', tokens: 1400 },
  survey_readout: { label: 'survey results', tool: 'survey', tokens: 1600 },
  pmf_experiment: { label: 'product-market fit experiment', tool: 'pmf', tokens: 1000 },
  pmf_readout: { label: 'product-market fit results', tool: 'pmf', tokens: 1100 },
  design_brief: { label: 'design brief', tool: 'design', tokens: 1300 },
  prototype: { label: 'prototype record', tool: 'design', tokens: 800 },
  development_handoff: { label: 'development handoff', tool: 'build', tokens: 1500 },
  build_receipt: { label: 'build record', tool: 'build', tokens: 700 },
  usability_protocol: { label: 'usability test plan', tool: 'usability', tokens: 1200 },
  usability_readout: { label: 'usability results', tool: 'usability', tokens: 1600 },
  ux_report: { label: 'research report', tool: 'synthesis', tokens: 2000 },
  followup_draft: { label: 'follow-up work item', tool: 'synthesis', tokens: 900 },
  deployment_plan: { label: 'deployment plan', tool: 'release', tokens: 900 },
  deployment_receipt: { label: 'deployment record', tool: 'release', tokens: 600 },
  live_plan: { label: 'live measurement plan', tool: 'live', tokens: 900 },
};

interface CorpusDocument {
  readonly title: string;
  readonly purpose: string;
  readonly sources: readonly ArtifactKind[];
  /** Estimated tokens to regenerate the whole document. */
  readonly tokens: number;
}

export const corpusDocuments = {
  prd: {
    title: 'Product requirements (PRD)', purpose: 'What is being built, for whom, and why.',
    sources: ['research_intent', 'pmf_experiment', 'pmf_readout', 'design_brief', 'ux_report'], tokens: 3200,
  },
  research_plan: {
    title: 'Research plan', purpose: 'Which questions are studied, how, and with whose consent.',
    sources: ['research_intent', 'survey_instrument', 'pmf_experiment', 'usability_protocol'], tokens: 2400,
  },
  architecture: {
    title: 'Architecture', purpose: 'How the affected code is structured and what changes.',
    sources: ['snapshot', 'development_handoff', 'build_receipt'], tokens: 2800,
  },
  system_design: {
    title: 'System design', purpose: 'Components, data flow and interfaces for the journey.',
    sources: ['snapshot', 'design_brief', 'development_handoff'], tokens: 2600,
  },
  design_spec: {
    title: 'Design specification', purpose: 'Needs, accessibility and the prototype that meets them.',
    sources: ['design_brief', 'prototype'], tokens: 2000,
  },
  test_plan: {
    title: 'Test plan', purpose: 'Acceptance checks, usability tasks and retest criteria.',
    sources: ['development_handoff', 'build_receipt', 'usability_protocol', 'followup_draft'], tokens: 1800,
  },
  task_list: {
    title: 'Task list', purpose: 'Ordered delivery work tied to evidence.',
    sources: ['development_handoff', 'followup_draft', 'deployment_plan'], tokens: 1200,
  },
  user_guide: {
    title: 'User guide', purpose: 'How people complete the journey after the change.',
    sources: ['prototype', 'build_receipt', 'ux_report'], tokens: 1600,
  },
  release_notes: {
    title: 'Release notes', purpose: 'What shipped, where, and how it was verified.',
    sources: ['deployment_plan', 'deployment_receipt', 'live_plan'], tokens: 900,
  },
} as const satisfies Record<string, CorpusDocument>;

export type CorpusDocumentId = keyof typeof corpusDocuments;
export const corpusDocumentIds = Object.keys(corpusDocuments) as CorpusDocumentId[];

/** Structural checks on the corpus. An empty list means every source and profile is valid. */
export function corpusProblems(): string[] {
  const known = new Set<string>(artifactKinds);
  const problems = corpusDocumentIds.flatMap((id) => {
    const document: CorpusDocument = corpusDocuments[id];
    const unknown = document.sources.filter((source) => !known.has(source)).map((source) => id + ': unknown source ' + source);
    return document.sources.length ? unknown : [...unknown, id + ': no sources'];
  });
  const profiled = artifactKinds.filter((kind) => !artifactProfiles[kind]).map((kind) => kind + ': no profile');
  return [...problems, ...profiled];
}
