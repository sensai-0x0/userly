/// <reference types="vite/client" />

declare module 'virtual:research-plan' {
  export const manifest: typeof import('../.archive/active-plan/spec/manifest.json');
  export const catalog: typeof import('../.archive/active-plan/evals/catalog.json');
  export const addonCaseIds: string[];
  export const documents: Record<
    'phaseMap' | 'buildOrder' | 'gatePolicy' | 'openDecisions' | 'dualHarness' | 'evalLoop' | 'evalTooling',
    string
  >;
}

declare module 'virtual:research-plan-files' {
  type Group = 'specifications' | 'evaluations' | 'harness' | 'planning';
  export const projectFiles: Array<{ path: string; group: Group; inherited: boolean }>;
  export const loadGroup: Record<Group, () => Promise<{ default: Record<string, string> }>>;
}

declare module 'virtual:llm-catalog' {
  const catalog: import('./llm/catalog.ts').PublicLlmCatalog;
  export default catalog;
}
