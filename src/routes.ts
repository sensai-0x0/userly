/**
 * Hash routes for the redesigned shell. Pure and import-free so it runs under
 * Node's test runner. Legacy hashes from before the redesign resolve to their
 * new destination and report `legacy: true`, so the shell can replace the URL
 * without breaking bookmarks or the back button.
 */

export type Area = 'home' | 'studio' | 'knowledge' | 'impact' | 'library' | 'settings' | 'not-found';

export interface Route {
  area: Area;
  /** View inside the area. Areas with a single view use the area name. */
  view: string;
  section?: string;
  detail?: string;
  /** Canonical hash without the leading `#`. */
  hash: string;
  legacy: boolean;
}

/** Studio documentation stages, addressed as `#studio/<stage>` before and after the redesign. */
export const studioStages = ['ideation', 'discovery', 'pmf', 'poc', 'usability', 'deployment'] as const;

export const areaViews = {
  home: ['home'],
  studio: ['workspace', 'interview', 'frame', 'codebase', 'artifacts', 'stage', 'quick-start'],
  knowledge: ['map', 'evidence', 'checks', 'activities'],
  impact: ['trace', 'propagate'],
  library: ['index', 'guide', 'methodology'],
  settings: ['index', 'application', 'workflow', 'models', 'integrations', 'plan', 'evaluations', 'engine'],
} as const satisfies Record<Exclude<Area, 'not-found'>, readonly string[]>;

type KnownArea = keyof typeof areaViews;

export const areaLabels: Record<Area, string> = {
  home: 'Home',
  studio: 'Studio',
  knowledge: 'Knowledge',
  impact: 'Product impact',
  library: 'Library',
  settings: 'Settings',
  'not-found': 'Page not found',
};

export const viewLabels: Record<string, string> = {
  'studio/interview': 'Conversation',
  'studio/frame': 'Research intake',
  'studio/codebase': 'Repository snapshot',
  'studio/artifacts': 'Research drafts',
  'studio/quick-start': 'Quick Start',
  'studio/stage': 'Documentation stages',
  'knowledge/map': 'Intelligence map',
  'knowledge/evidence': 'Evidence graph',
  'knowledge/checks': 'Evidence checks',
  'knowledge/activities': 'Research activities',
  'impact/trace': 'Product impact',
  'impact/propagate': 'Change propagation',
  'library/guide': 'Research phase guide',
  'settings/workflow': 'Workflow service',
  'settings/models': 'Models',
  'settings/integrations': 'Integrations',
  'settings/plan': 'Engineering plan',
  'settings/evaluations': 'Evaluations',
  'settings/engine': 'Research engine notes',
  'library/methodology': 'Research methods',
};

const gatePattern = /^g0[1-5]$/i;

/** Engine documents that moved from the methodology page to Settings › Developer reference. */
const engineSections = ['architecture', 'memory', 'decisions'];

/** Legacy project tool → new area and view. */
const legacyTools: Record<string, [KnownArea, string]> = {
  intake: ['studio', 'frame'],
  repository: ['studio', 'codebase'],
  drafts: ['studio', 'artifacts'],
  graph: ['knowledge', 'evidence'],
  validate: ['knowledge', 'checks'],
  propagate: ['impact', 'propagate'],
};

/** Hashes from the first, unreleased pass of the shell (research/insights areas). */
const interimViews: Record<string, Record<string, [KnownArea, string]>> = {
  research: { '': ['knowledge', 'map'], map: ['knowledge', 'map'], intake: ['studio', 'frame'], repository: ['studio', 'codebase'], drafts: ['studio', 'artifacts'] },
  insights: { '': ['knowledge', 'evidence'], graph: ['knowledge', 'evidence'], checks: ['knowledge', 'checks'] },
};

function build(area: Area, view: string, legacy: boolean, section?: string, detail?: string): Route {
  const single = areaViews[area as KnownArea]?.length === 1 || area === 'not-found';
  const isDefault = !single && areaViews[area as KnownArea]?.[0] === view;
  const direct = (area === 'library' && view === 'guide') || (area === 'studio' && view === 'stage');
  const parts = direct && section
    ? [area, section]
    : [area, ...(single || (isDefault && !section) ? [] : [view]), ...(section ? [section] : []), ...(section && detail ? [detail] : [])];
  return {
    area, view, legacy,
    ...(section ? { section } : {}),
    ...(section && detail ? { detail } : {}),
    hash: area === 'not-found' ? '' : parts.join('/'),
  };
}

function notFound(): Route {
  return { area: 'not-found', view: 'not-found', hash: '', legacy: false };
}

function resolveLegacy(page: string, section?: string, detail?: string): Route | undefined {
  if (page === '' || page === 'overview') return build('home', 'home', page === 'overview');
  if (page === 'map') return build('knowledge', 'map', true);
  if (page === 'runtime') return build('settings', 'workflow', true, section);
  if (page === 'methodology') {
    return section && engineSections.includes(section) ? build('settings', 'engine', true, section) : build('library', page, true);
  }
  if (page === 'plan' || page === 'evaluations') return build('settings', page, true, section, detail);
  const interim = interimViews[page]?.[section ?? ''];
  if (interim) return build(interim[0], interim[1], true, detail);
  if (gatePattern.test(page)) return build('library', 'guide', true, page.toUpperCase());
  if (page === 'project') {
    const target = legacyTools[section ?? 'intake'];
    return target ? build(target[0], target[1], true, detail) : undefined;
  }
  return undefined;
}

function resolveCurrent(area: KnownArea, rest: string[]): Route | undefined {
  const views: readonly string[] = areaViews[area];
  if (views.length === 1) return build(area, views[0], false, rest[0], rest[1]);
  if (area === 'library' && rest[0] && gatePattern.test(rest[0])) return build(area, 'guide', false, rest[0].toUpperCase());
  if (area === 'library' && (rest[0] === 'plan' || rest[0] === 'evaluations')) return build('settings', rest[0], true, rest[1], rest[2]);
  if (area === 'library' && rest[0] === 'methodology' && rest[1]) {
    return engineSections.includes(rest[1]) ? build('settings', 'engine', true, rest[1]) : build('library', 'methodology', true);
  }
  if (area === 'studio' && (studioStages as readonly string[]).includes(rest[0] ?? '')) return build(area, 'stage', false, rest[0]);
  const [view = views[0], section, detail] = rest;
  if (!views.includes(view) || view === 'guide' || view === 'stage') return undefined;
  return build(area, view, false, section, detail);
}

/** Resolve a `location.hash` (with or without `#`) to a route. Never throws. */
export function resolveRoute(rawHash: string): Route {
  // Segments stay URI-encoded, as before the redesign. Views decode what they read.
  const [page = '', ...rest] = rawHash.replace(/^#/, '').split('/');
  const known = Object.hasOwn(areaViews, page) ? resolveCurrent(page as KnownArea, rest) : resolveLegacy(page, rest[0], rest[1]);
  return known ?? notFound();
}

/** Accessible title for a route, used for the document title, breadcrumb and main landmark. */
export function routeTitle(route: Route): string {
  return viewLabels[route.area + '/' + route.view] ?? areaLabels[route.area];
}

export function routeHref(route: Pick<Route, 'hash'>) {
  return '#' + route.hash;
}
