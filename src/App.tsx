import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { WorkspaceNavigation, WorkspaceSearch, projectViews } from '@src/components/WorkspaceNavigation';
import { WorkspaceOverview } from '@src/components/WorkspaceOverview';
import { ShellHeader } from '@src/components/ShellHeader';
import { Toast, type Notice } from '@src/components/ui/Toast';
import { phaseFromHash } from '@src/planning';
import { projectProgress, visibleTools } from '@src/research/progress';
import { loadWorkspace, saveWorkspace, type Workspace } from '@src/research/workspace';
import type { RuntimeSession } from '@src/research/runtime-client';

const PhaseGuide = lazy(() => import('@src/components/PhaseGuide')
  .then(({ PhaseGuide }) => ({ default: PhaseGuide })));
const ProjectWorkspace = lazy(() => import('@src/components/ProjectWorkspace')
  .then(({ ProjectWorkspace }) => ({ default: ProjectWorkspace })));
const ProjectMap = lazy(() => import('@src/components/ProjectMap')
  .then(({ ProjectMap }) => ({ default: ProjectMap })));
const Evaluations = lazy(() => import('@src/components/Evaluations')
  .then(({ Evaluations }) => ({ default: Evaluations })));
const Methodology = lazy(() => import('@src/components/Methodology')
  .then(({ Methodology }) => ({ default: Methodology })));
const PlanReference = lazy(() => import('@src/components/PlanReference')
  .then(({ PlanReference }) => ({ default: PlanReference })));
const StageWorkspace = lazy(() => import('@src/components/workspace/StageWorkspace')
  .then(({ StageWorkspace }) => ({ default: StageWorkspace })));
const RuntimeWorkspace = lazy(() => import('@src/components/RuntimeWorkspace')
  .then(({ RuntimeWorkspace }) => ({ default: RuntimeWorkspace })));

function subscribeToHash(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

function readHash() {
  return window.location.hash;
}

export type ApplyChange = (change: (state: Workspace) => Workspace, success: string) => void;

export function App() {
  const hash = useSyncExternalStore(subscribeToHash, readHash);
  const [page, section, detail] = hash.slice(1).split('/');
  const [state, setState] = useState(() => loadWorkspace(localStorage));
  const workspace = useRef(state);
  const [session, setSession] = useState<RuntimeSession | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const lastHash = useRef(hash);
  const progress = useMemo(() => projectProgress(state), [state]);
  const tools = useMemo(() => visibleTools(state), [state]);
  const overview = page === '' || page === 'overview';
  const projectView = projectViews.find(({ id }) => id === section) ?? projectViews[0];
  const phase = phaseFromHash(hash);
  const labels: Record<string, [string, string]> = {
    overview: ['Overview', '#overview'],
    project: [projectView.label, '#project/' + projectView.id],
    map: ['Project map', '#map'],
    evaluations: ['Evaluations', '#evaluations'],
    methodology: ['Methodology', '#methodology'],
    plan: ['Plan', '#plan'],
    runtime: ['Workflow API', '#runtime'],
    studio: ['Research studio', '#studio'],
  };
  const [title, active] = labels[overview ? 'overview' : page] ?? [phase.name, '#G01'];

  const apply: ApplyChange = (change, success) => {
    try {
      const previous = workspace.current;
      const saved = saveWorkspace(localStorage, previous, change(previous));
      workspace.current = saved;
      setState(saved);
      const next = projectProgress(saved).next;
      const action = next && next.href !== window.location.hash ? { href: next.href, label: 'Next: ' + next.title } : undefined;
      setNotice({ text: success, error: false, action });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Could not save the project to this browser.', error: true });
    }
  };

  useEffect(() => {
    document.title = title + ' · Userly';
    if (lastHash.current !== hash) {
      lastHash.current = hash;
      setNotice(null);
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
  }, [hash, title]);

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

  return (
    <>
      <a href="#workspace-content" className="skip-link" onClick={(event) => {
        event.preventDefault();
        main.current?.focus();
        main.current?.scrollIntoView({ block: 'start' });
      }}>Skip to workspace</a>
      <div className="app-shell" data-stage={progress.started ? 'project' : 'new'}>
        <WorkspaceNavigation active={active} state={state} progress={progress} tools={tools} />
        <div className="shell-content">
          <ShellHeader title={title} hash={hash} state={state} progress={progress} onSearch={() => setSearchOpen(true)} />
          <main ref={main} tabIndex={-1} className="shell-main" id="workspace-content" aria-label={title}>
            <div className="view-enter" key={page === 'project' ? page + '/' + projectView.id : page || 'overview'}>
              <Suspense fallback={<div className="view-loading" role="status">Loading {title.toLowerCase()}…</div>}>
                {overview ? <WorkspaceOverview state={state} progress={progress} /> :
                  page === 'project' ? <ProjectWorkspace section={projectView.id} draftKind={detail} state={state} progress={progress} apply={apply}
                    onNotice={(text, error = false) => setNotice({ text, error })} /> :
                  page === 'map' ? <ProjectMap progress={progress} /> :
                  page === 'evaluations' ? <Evaluations key={section} suiteId={section ?? 'WORKSPACE'} /> :
                  page === 'methodology' ? <Methodology section={section ?? 'WORKSPACE'} /> :
                  page === 'plan' ? <PlanReference section={section ?? 'WORKSPACE'} contractId={detail} /> :
                  page === 'studio' ? <StageWorkspace session={session} onSession={setSession} section={section}
                    onNotice={(text) => setNotice({ text, error: false })} /> :
                  page === 'runtime' ? <RuntimeWorkspace session={session} onSession={setSession} section={section} onNotice={(text) => setNotice({ text, error: false })} /> :
                  <PhaseGuide phase={phase} />}
              </Suspense>
            </div>
          </main>
        </div>
      </div>
      <WorkspaceSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className="sr-only" aria-live="polite" aria-atomic="true">{notice && !notice.error ? notice.text : ''}</div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">{notice?.error ? notice.text : ''}</div>
      {notice && <Toast key={notice.text + String(notice.error)} notice={notice} onDismiss={dismiss} />}
    </>
  );
}
