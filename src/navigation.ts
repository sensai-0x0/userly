/**
 * Navigation model for the redesigned shell: primary areas, the views inside
 * each area with progressive reveal, and the unified search index. Pure data
 * and functions so the rules are testable without React.
 */
import type { IconName } from './components/ui/Icon.tsx';
import type { ProjectProgress, ToolId } from './research/progress.ts';
import type { Area } from './routes.ts';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  detail: string;
}

export interface AreaItem extends NavItem { area: Area }

/** The four places a user works, in the order of the learning loop. */
export const primaryAreas: readonly AreaItem[] = [
  { area: 'home', href: '#home', label: 'Home', icon: 'home', detail: 'Where your study stands and what to do next.' },
  { area: 'studio', href: '#studio', label: 'Studio', icon: 'spark', detail: 'Frame the study, pin the code and draft research artifacts.' },
  { area: 'knowledge', href: '#knowledge', label: 'Knowledge', icon: 'graph', detail: 'What is known, how it connects and what is still uncertain.' },
  { area: 'impact', href: '#impact', label: 'Product impact', icon: 'cycle', detail: 'Carry decisions into engineering and measured outcomes.' },
];

export const supportAreas: readonly AreaItem[] = [
  { area: 'library', href: '#library', label: 'Library', icon: 'book', detail: 'Methodology, phase guides and engineering reference.' },
  { area: 'settings', href: '#settings', label: 'Settings', icon: 'server', detail: 'Connections, integrations and developer reference.' },
];

/** Project tools: the original workbench views, now placed inside areas. */
export const projectViews = [
  { id: 'intake', label: 'Research intake', icon: 'intake', detail: 'Define the decision, audience, and study methods.' },
  { id: 'repository', label: 'Repository snapshot', icon: 'repo', detail: 'Pin a commit and connect a file to your journey.' },
  { id: 'graph', label: 'Evidence graph', icon: 'graph', detail: 'Trace the path from a product goal to evidence.' },
  { id: 'drafts', label: 'Research drafts', icon: 'drafts', detail: 'Prepare a survey, protocol, or decision memo.' },
  { id: 'validate', label: 'Evidence checks', icon: 'check', detail: 'Check a brief and its citations locally.' },
  { id: 'propagate', label: 'Change propagation', icon: 'cycle', detail: 'Push a change back and forward through every affected document.' },
] as const satisfies readonly { id: ToolId; label: string; icon: IconName; detail: string }[];

export interface AreaTab extends NavItem { view: string; tool?: ToolId }

const tool = (id: ToolId, view: string, href: string): AreaTab => {
  const item = projectViews.find((entry) => entry.id === id)!;
  return { view, tool: id, href, label: item.label, icon: item.icon, detail: item.detail };
};

const allTabs: Partial<Record<Area, readonly AreaTab[]>> = {
  studio: [
    { view: 'workspace', href: '#studio', label: 'Workspace', icon: 'spark', detail: 'The study at a glance and the next useful action.' },
    { view: 'interview', href: '#studio/interview', label: 'Conversation', icon: 'cycle', detail: 'Talk or type through each phase with a research agent.' },
    tool('intake', 'frame', '#studio/frame'),
    tool('repository', 'codebase', '#studio/codebase'),
    tool('drafts', 'artifacts', '#studio/artifacts'),
  ],
  knowledge: [
    { view: 'map', href: '#knowledge', label: 'Intelligence map', icon: 'map', detail: 'Every step from framing the study to live measurement.' },
    tool('graph', 'evidence', '#knowledge/evidence'),
    tool('validate', 'checks', '#knowledge/checks'),
    { view: 'activities', href: '#knowledge/activities', label: 'Research activities', icon: 'compass', detail: 'Surveys, interviews, usability sessions and synthesis, by purpose.' },
  ],
  impact: [
    { view: 'trace', href: '#impact', label: 'Trace', icon: 'target', detail: 'From product intent through evidence and engineering to measured outcomes.' },
    tool('propagate', 'propagate', '#impact/propagate'),
  ],
};

/** Tools that are always available, whatever the project state. */
const alwaysAvailable: readonly ToolId[] = ['validate'];

/** Tabs for an area, hiding project tools that are not useful yet. */
export function areaTabs(area: Area, tools: readonly ToolId[]): { visible: AreaTab[]; hidden: AreaTab[] } {
  const tabs = allTabs[area] ?? [];
  const shown = (tab: AreaTab) => !tab.tool || tools.includes(tab.tool) || alwaysAvailable.includes(tab.tool);
  return { visible: tabs.filter(shown), hidden: tabs.filter((tab) => !shown(tab)) };
}

export const libraryItems: readonly NavItem[] = [
  { href: '#library/G01', label: 'Research phase guide', icon: 'compass', detail: 'Inputs, deliverables and human review for each gate.' },
  { href: '#library/methodology', label: 'Research methods', icon: 'book', detail: 'Research types, sampling and the evidence each method can support.' },
];

/** Developer material: reachable from Settings, never from the primary navigation. */
export const engineeringItems: readonly NavItem[] = [
  { href: '#settings/plan', label: 'Engineering plan', icon: 'list', detail: 'Implementation plan, contracts and source files.' },
  { href: '#settings/evaluations', label: 'Evaluations', icon: 'flask', detail: 'Automated evaluation cases for each gate.' },
  { href: '#settings/engine', label: 'Research engine notes', icon: 'book', detail: 'Architecture, memory model and validation decisions.' },
];

export const settingsItems: readonly NavItem[] = [
  { href: '#settings/workflow', label: 'Workflow service', icon: 'server', detail: 'Connect to authoritative project records, history and commands.' },
  { href: '#settings/models', label: 'Models', icon: 'spark', detail: 'Choose the language model used for documentation synthesis.' },
  { href: '#settings/integrations', label: 'Integrations', icon: 'cycle', detail: 'Set up repository, research and AI providers.' },
];

export type SearchKind = 'Page' | 'Step' | 'Draft' | 'Studio stage' | 'Phase guide';

export interface SearchEntry { href: string; label: string; icon: IconName; kind: SearchKind; keywords: string }

export interface SearchSource {
  progress: ProjectProgress;
  drafts: readonly { kind: string; title: string }[];
  studioStages: readonly { id: string; label: string }[];
  phases: readonly { id: string; name: string }[];
}

/** Everything the unified search can reach. Duplicate destinations keep their first entry. */
export function searchEntries({ progress, drafts, studioStages, phases }: SearchSource): SearchEntry[] {
  const pages = [...primaryAreas, ...supportAreas].map(({ href, label, icon, detail }) => ({ href, label, icon, kind: 'Page' as const, keywords: detail }));
  const views = (['studio', 'knowledge', 'impact'] as const).flatMap((area) => (allTabs[area] ?? [])
    .map(({ href, label, icon, detail }) => ({ href, label, icon, kind: 'Page' as const, keywords: detail })));
  const quickStart: NavItem = { href: '#studio/quick-start', label: 'Quick Start', icon: 'flask', detail: 'Run a sample experiment with synthetic data.' };
  const reference = [quickStart, ...libraryItems, ...engineeringItems, ...settingsItems]
    .map(({ href, label, icon, detail }) => ({ href, label, icon, kind: 'Page' as const, keywords: detail }));
  const steps = progress.stages.map((stage) => ({
    href: stage.href, label: stage.title, icon: 'target' as const, kind: 'Step' as const, keywords: stage.action + ' ' + stage.summary,
  }));
  const saved = drafts.map(({ kind, title }) => ({
    href: '#studio/artifacts/' + kind, label: title + ' draft', icon: 'drafts' as const, kind: 'Draft' as const, keywords: 'saved draft ' + kind,
  }));
  const stages = studioStages.map(({ id, label }) => ({
    href: '#studio/' + id, label, icon: 'spark' as const, kind: 'Studio stage' as const, keywords: 'studio documentation ' + id,
  }));
  const guides = phases.map(({ id, name }) => ({
    href: '#library/' + id, label: id + ' ' + name, icon: 'compass' as const, kind: 'Phase guide' as const, keywords: 'gate phase',
  }));
  const seen = new Set<string>();
  return [...pages, ...views, ...reference, ...steps, ...saved, ...stages, ...guides].filter((entry) => {
    const key = entry.href + '|' + entry.label;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Case-insensitive match of every term against label, kind, keywords and destination. */
export function searchMatches(entries: readonly SearchEntry[], query: string): SearchEntry[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return entries.filter((entry) => entry.kind === 'Page');
  return entries.filter((entry) => {
    const text = (entry.label + ' ' + entry.kind + ' ' + entry.keywords + ' ' + entry.href).toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}
