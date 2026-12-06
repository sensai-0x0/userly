import type { manifest } from 'virtual:research-plan';

export interface Phase {
  id: `G0${1 | 2 | 3 | 4 | 5}`;
  milestone: `phase-${1 | 2 | 3 | 4 | 5}`;
  name: string;
  scope: 'POC' | 'Post-POC';
  summary: string;
  inputs: readonly string[];
  outputs: readonly string[];
  review: string;
}

type Specification = Extract<(typeof manifest.entries)[number], { target_path: string }>;

export const phases: readonly Phase[] = [
  {
    id: 'G01',
    milestone: 'phase-1',
    name: 'Current state & intent',
    scope: 'POC',
    summary: 'Establish what exists in one repository and connect the selected web journey to product goals and pinned code.',
    inputs: [
      'Authorised repository scope and a resolved commit SHA',
      'Product brief if available, with missing goals marked as unknown',
    ],
    outputs: [
      'State snapshot and UX inventory',
      'Dependency graph with source references',
      'Maturity assessment and explicit evidence gaps',
    ],
    review: 'Resolve missing repository authorisation with a human reviewer before reading the source.',
  },
  {
    id: 'G02',
    milestone: 'phase-2',
    name: 'Discovery & survey',
    scope: 'POC',
    summary: 'Define a focused study and collect evidence about the people, needs, and alternatives relevant to the journey.',
    inputs: [
      'Study objective and authorised inputs',
      'Participant consent before collecting or importing real responses',
    ],
    outputs: [
      'Neutral survey or interview question pack',
      'Provisional segments and personas',
      'Evidence register with sample size, missingness, and limitations',
    ],
    review: 'Obtain scoped approval before publishing a survey.',
  },
  {
    id: 'G03',
    milestone: 'phase-3',
    name: 'PMF exploration',
    scope: 'POC',
    summary: 'Define a falsifiable product-market-fit hypothesis and identify the behavioural evidence that could support or challenge it.',
    inputs: [
      'Defined problem or user-need hypothesis',
      'Authorised evidence for analysis',
    ],
    outputs: [
      'Falsifiable hypothesis, method, and experiment criteria',
      'Signal register with evidence limitations',
      'Draft POC scope tied to the hypothesis',
    ],
    review: 'Agree consequential thresholds and obtain approval for any experiment launch that requires it.',
  },
  {
    id: 'G04',
    milestone: 'phase-4',
    name: 'POC & usability',
    scope: 'POC',
    summary: 'Evaluate one testable journey and turn usability evidence into a traceable delivery recommendation.',
    inputs: [
      'Agreed hypothesis, testable journey, and research protocol',
      'Participant consent before usability sessions',
    ],
    outputs: [
      'Browser flow and accessibility results where available',
      'Separate manual review and participant findings',
      'Decision memo and local issue draft linked to evidence and code',
    ],
    review: 'Agree the protocol before participant testing. Obtain approval for consequential changes or external write-back.',
  },
  {
    id: 'G05',
    milestone: 'phase-5',
    name: 'Live UX',
    scope: 'Post-POC',
    summary: 'Use approved product signals to identify friction and evaluate whether changes improved the journey.',
    inputs: [
      'Usable deployment and approved instrumentation plan',
      'Consent, privacy, and retention controls',
    ],
    outputs: [
      'Validated event quality and friction register',
      'Evidence-linked backlog',
      'Before-and-after comparison or an explicit pending baseline',
    ],
    review: 'Obtain approval for instrumentation, collection changes, publication, and write-back. Replay stays off unless separately approved.',
  },
];

export function planVersion(version: string) {
  return version.split('.').slice(0, 2).join('.');
}

export function planFileLink(path: string) {
  return `#settings/plan/files/${encodeURIComponent(path)}`;
}

export function phaseFromHash(hash: string): Phase {
  const id = hash.slice(1).toUpperCase();
  return phases.find((phase) => phase.id === id) ?? phases[0];
}

export function getSpecifications(entries: typeof manifest.entries, phase: Phase, query = ''): Specification[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((entry): entry is Specification => {
    if (entry.milestone !== phase.milestone || entry.kind !== 'implementation' || !entry.target_path) {
      return false;
    }

    const searchable = [
      entry.id,
      entry.description,
      entry.acceptance,
      entry.target_path,
      ...entry.depends_on,
    ].join(' ').toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
}
