import { addonCaseIds, catalog } from 'virtual:research-plan';
import { phases } from './planning';

export const evaluationSuites = [
  { id: 'WORKSPACE', name: 'Workspace browser checks' },
  { id: 'ADDON', name: 'v0.4 Eval add-on' },
  { id: 'ALL', name: 'All cases' },
  { id: 'G00', name: 'G00 · Shared engineering' },
  ...phases.map((phase) => ({ id: phase.id, name: `${phase.id} · ${phase.name}` })),
  { id: 'AGENT', name: 'Optional coding harness' },
];

const addonCases = new Set(addonCaseIds);

export function getEvaluations(suite: string, query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return catalog.cases.filter((evaluation) => {
    const inSuite = suite === 'ADDON' ? addonCases.has(evaluation.id) : suite === 'ALL' || evaluation.phase === suite;
    if (!inSuite) return false;
    const text = [
      evaluation.id, evaluation.title, evaluation.expected, ...evaluation.spec_ids,
    ].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export const graderLabels: Record<string, string> = {
  playwright: 'Runnable in browser',
  pytest: 'Research runtime required',
  human: 'Requires human review',
  harness: 'Requires installed harness',
};
