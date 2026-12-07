import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { WorkspaceNavigation } from '@src/components/WorkspaceNavigation';
import { WorkspaceSearch } from '@src/components/WorkspaceSearch';
import { AreaTabs, LibraryIndex, NotFound, ResearchActivities } from '@src/components/AreaPages';
import { WorkspaceOverview } from '@src/components/WorkspaceOverview';
import { ShellHeader } from '@src/components/ShellHeader';
import { Toast, type Notice } from '@src/components/ui/Toast';
import { ViewBoundary } from '@src/components/ui/ViewBoundary';
import { phaseFromHash } from '@src/planning';
import { projectProgress, visibleTools, type ProjectProgress, type ToolId } from '@src/research/progress';
import { areaLabels, resolveRoute, routeTitle, type Route } from '@src/routes';
import { loadWorkspace, saveWorkspace, type Workspace } from '@src/research/workspace';
import { readSidebarOpen, writeSidebarOpen } from '@src/research/sidebar';
import { readThemePreference, resolveTheme, writeThemePreference, type ThemePreference } from '@src/theme';
import { applyDocumentTheme } from '@src/components/ui/applyDocumentTheme';
import type { LifecycleStage } from '@src/workflow/lifecycle';
import type { EnhancementResponse } from '@src/workflow/stage-http-contracts';
import type { RuntimeSession } from '@src/research/runtime-client';

const SettingsPage = lazy(() => import('@src/components/SettingsPage')
  .then(({ SettingsPage }) => ({ default: SettingsPage })));
const QuickStart = lazy(() => import('@src/components/QuickStart')
  .then(({ QuickStart }) => ({ default: QuickStart })));
const StudyWorkspace = lazy(() => import('@src/components/StudyWorkspace')
  .then(({ StudyWorkspace }) => ({ default: StudyWorkspace })));
const ImpactArea = lazy(() => import('@src/components/impact/ImpactArea')
  .then(({ ImpactArea }) => ({ default: ImpactArea })));
const PhaseGuide = lazy(() => import('@src/components/PhaseGuide')
  .then(({ PhaseGuide }) => ({ default: PhaseGuide })));
const ProjectWorkspace = lazy(() => import('@src/components/ProjectWorkspace')
  .then(({ ProjectWorkspace }) => ({ default: ProjectWorkspace })));
const ProjectMap = lazy(() => import('@src/components/ProjectMap')
  .then(({ ProjectMap }) => ({ default: ProjectMap })));
const Evaluations = lazy(() => import('@src/components/Evaluations')
  .then(({ Evaluations }) => ({ default: Evaluations })));
const ModelSettings = lazy(() => import('@src/components/ModelSettings')
  .then(({ ModelSettings }) => ({ default: ModelSettings })));
const Methodology = lazy(() => import('@src/components/Methodology')
  .then(({ Methodology }) => ({ default: Methodology })));
const PlanReference = lazy(() => import('@src/components/PlanReference')
  .then(({ PlanReference }) => ({ default: PlanReference })));
const StageWorkspace = lazy(() => import('@src/components/workspace/StageWorkspace')
  .then(({ StageWorkspace }) => ({ default: StageWorkspace })));
const InterviewView = lazy(() => import('@src/components/interview/InterviewView')
  .then(({ InterviewView }) => ({ default: InterviewView })));
const RuntimeWorkspace = lazy(() => import('@src/components/RuntimeWorkspace')
  .then(({ RuntimeWorkspace }) => ({ default: RuntimeWorkspace })));

function subscribeToHash(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

function readHash() {
  return window.location.hash;
}

/** Storage can be blocked (private modes, policy); the shell still works without it. */
function browserStorage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

function subscribeToSystemTheme(update: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
}

function systemPrefersDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export type ApplyChange = (change: (state: Workspace) => Workspace, success: string) => void;

type Previews = Partial<Record<LifecycleStage, EnhancementResponse>>;

export function App() {
  const hash = useSyncExternalStore(subscribeToHash, readHash);
  const route = useMemo(() => resolveRoute(hash), [hash]);
  const [theme, setTheme] = useState<ThemePreference>(() => readThemePreference(browserStorage()));
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, systemPrefersDark, () => false);
  const resolvedTheme = resolveTheme(theme, systemDark);
  const [state, setState] = useState(() => loadWorkspace(localStorage));
  const [navOpen, setNavOpen] = useState(() =>
    readSidebarOpen(browserStorage(), window.matchMedia('(max-width: 850px)').matches));
  const workspace = useRef(state);
  const [session, setSession] = useState<RuntimeSession | null>(null);
  const [previews, setPreviews] = useState<Previews>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [reduceMotion, setReduceMotion] = useState(() => {
    try { return localStorage.getItem('userly.reduce-motion') === 'true'; } catch { return false; }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const lastHash = useRef(route.hash);
  const progress = useMemo(() => projectProgress(state), [state]);
  const tools = useMemo(() => visibleTools(state), [state]);
  const title = routeTitle(route);
  const settingsView = route.area === 'settings' && ['index', 'application', 'integrations'].includes(route.view);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(reduceMotion);
  }, [reduceMotion]);

  function changeMotionPreference(enabled: boolean) {
    setReduceMotion(enabled);
    try {
      localStorage.setItem('userly.reduce-motion', String(enabled));
    } catch {
      setNotice({ text: 'This browser could not save your motion preference.', error: true });
    }
  }

  const apply: ApplyChange = (change, success) => {
    try {
      const previous = workspace.current;
      const saved = saveWorkspace(localStorage, previous, change(previous));
      workspace.current = saved;
      setState(saved);
      const next = projectProgress(saved).next;
      const here = resolveRoute(window.location.hash);
      // Home and the Studio workspace already lead with the next step; the toast would repeat it.
      const leadsWithNext = here.area === 'home' || (here.area === 'studio' && here.view === 'workspace');
      const action = next && !leadsWithNext && next.href !== '#' + here.hash ? { href: next.href, label: 'Next: ' + next.title } : undefined;
      setNotice({ text: success, error: false, action });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Could not save the project to this browser.', error: true });
    }
  };

  // Old bookmarks keep working: a legacy hash is replaced in place, without a new history entry.
  useEffect(() => {
    if (route.legacy) window.history.replaceState(window.history.state, '', '#' + route.hash);
  }, [route]);

  // A drawer is a visit-level choice; only the wide-screen layout is remembered.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 850px)').matches) writeSidebarOpen(browserStorage(), navOpen);
  }, [navOpen]);

  useEffect(() => {
    applyDocumentTheme(resolvedTheme);
    writeThemePreference(browserStorage(), theme);
  }, [resolvedTheme, theme]);

  useEffect(() => {
    document.title = title + ' · Userly';
    if (lastHash.current !== route.hash) {
      const closingIntegrations = lastHash.current === 'settings/integrations' && route.hash === 'settings/application';
      lastHash.current = route.hash;
      setNotice(null);
      window.scrollTo(0, 0);
      if (!closingIntegrations) main.current?.focus({ preventScroll: true });
    }
  }, [route.hash, title]);

  useEffect(() => {
    function search(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !event.isComposing) {
        event.preventDefault();
        setSearchOpen((value) => !value);
      }
    }
    window.addEventListener('keydown', search);
    return () => window.removeEventListener('keydown', search);
  }, []);

  function dismiss() {
    const focused = document.activeElement;
    setNotice(null);
    if (focused instanceof HTMLElement && focused.closest('.app-toast')) main.current?.focus({ preventScroll: true });
  }

  const onNotice = (text: string, error = false) => setNotice({ text, error });
  return (
    <>
      <a href="#workspace-content" className="skip-link" onClick={(event) => {
        event.preventDefault();
        main.current?.focus();
        main.current?.scrollIntoView({ block: 'start' });
      }}>Skip to workspace</a>
      <div className="app-shell" data-stage={progress.started ? 'project' : 'new'} data-sidebar={navOpen ? 'open' : 'collapsed'}>
        <WorkspaceNavigation area={route.area} state={state} progress={progress} session={session}
          open={navOpen} onOpenChange={setNavOpen} />
        <div className="shell-content">
          <ShellHeader route={route} progress={progress} onSearch={() => setSearchOpen(true)}
            theme={resolvedTheme} onTheme={setTheme} />
          <main ref={main} tabIndex={-1} className="shell-main" id="workspace-content" aria-label={title}>
            {route.view !== 'quick-start' && <AreaTabs area={route.area} view={route.view} tools={tools} label={areaLabels[route.area]} />}
            <div className="view-enter" key={settingsView ? 'settings/preferences' : route.area + '/' + route.view}>
              <ViewBoundary title={title}>
                <Suspense fallback={<div className="view-loading" role="status">Loading {title.toLowerCase()}…</div>}>
                  <RouteView route={route} hash={hash} state={state} progress={progress} apply={apply}
                    session={session} onSession={(next) => { setSession(next); setPreviews({}); }} onNotice={onNotice}
                    theme={theme} onTheme={setTheme}
                    previews={previews} onPreview={(stage, preview) => setPreviews((current) => ({ ...current, [stage]: preview }))}
                    reduceMotion={reduceMotion} onReduceMotion={changeMotionPreference} />
                </Suspense>
              </ViewBoundary>
            </div>
          </main>
        </div>
      </div>
      <WorkspaceSearch open={searchOpen} onClose={() => setSearchOpen(false)} state={state} progress={progress} />
      <div className="sr-only" aria-live="polite" aria-atomic="true">{notice && !notice.error ? notice.text : ''}</div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">{notice?.error ? notice.text : ''}</div>
      {notice && <Toast key={notice.text + String(notice.error)} notice={notice} onDismiss={dismiss} />}
    </>
  );
}

interface RouteViewProps {
  route: Route; hash: string; state: Workspace; progress: ProjectProgress; apply: ApplyChange;
  previews: Previews; onPreview: (stage: LifecycleStage, preview: EnhancementResponse) => void;
  reduceMotion: boolean; onReduceMotion: (enabled: boolean) => void;
  session: RuntimeSession | null; onSession: (session: RuntimeSession | null) => void; onNotice: (text: string, error?: boolean) => void;
  theme: ThemePreference; onTheme: (theme: ThemePreference) => void;
}

/** One view per route. Views are the inherited workbench components, placed in their new areas. */
function RouteView({
  route, hash, state, progress, apply, session, onSession, onNotice, theme, onTheme, previews, onPreview, reduceMotion, onReduceMotion,
}: RouteViewProps) {
  const project = (section: ToolId, draftKind?: string) => (
    <ProjectWorkspace section={section} draftKind={draftKind} state={state} progress={progress} apply={apply} onNotice={onNotice} />
  );
  switch (route.area) {
    case 'home': return <WorkspaceOverview state={state} progress={progress} />;
    case 'studio':
      if (route.view === 'quick-start') return <QuickStart />;
      if (route.view === 'stage') return <StageWorkspace session={session} onSession={onSession} section={route.section} studyId={state.brief.project}
        previews={previews} onPreview={onPreview} onNotice={(text) => onNotice(text)} />;
      if (route.view === 'interview') return <InterviewView session={session} onSession={onSession} section={route.section} studyId={state.brief.project} />;
      if (route.view === 'frame') return project('intake');
      if (route.view === 'codebase') return project('repository');
      if (route.view === 'artifacts') return project('drafts', route.section);
      return <StudyWorkspace state={state} progress={progress} apply={apply} />;
    case 'knowledge':
      if (route.view === 'evidence') return project('graph');
      if (route.view === 'checks') return project('validate');
      if (route.view === 'activities') return <ResearchActivities />;
      return <ProjectMap progress={progress} state={state} />;
    case 'impact': return route.view === 'propagate' ? project('propagate') : <ImpactArea state={state} section={route.section} session={session} />;
    case 'library':
      if (route.view === 'guide') return <PhaseGuide phase={phaseFromHash('#' + route.section)} />;
      if (route.view === 'methodology') return <Methodology />;
      return <LibraryIndex />;
    case 'settings':
      if (route.view === 'workflow') return <RuntimeWorkspace session={session} onSession={onSession} section={route.section} detail={route.detail} studyId={state.brief.project} onNotice={(text) => onNotice(text)} />;
      if (route.view === 'models') return <ModelSettings session={session} />;
      if (route.view === 'engine') return <Methodology developer section={route.section} />;
      if (route.view === 'plan') return <PlanReference section={route.section ?? 'WORKSPACE'} contractId={route.detail} />;
      if (route.view === 'evaluations') return <Evaluations key={route.section} suiteId={route.section ?? 'WORKSPACE'} />;
      return <SettingsPage view={route.view} session={session} studyId={state.brief.project} onSession={onSession}
        reduceMotion={reduceMotion} onReduceMotion={onReduceMotion} theme={theme} onTheme={onTheme} />;
    default: return <NotFound hash={hash} />;
  }
}
