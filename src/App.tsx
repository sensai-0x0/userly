import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon, WorkspaceNavigation, WorkspaceSearch, projectViews } from '@src/components/WorkspaceNavigation';
import { WorkspaceOverview } from '@src/components/WorkspaceOverview';
import { phaseFromHash } from '@src/planning';
import { loadWorkspace, saveWorkspace, type Workspace } from '@src/research/workspace';
import type { RuntimeSession } from '@src/research/runtime-client';
const PhaseGuide = lazy(() => import('@src/components/PhaseGuide')
  .then(({ PhaseGuide }) => ({ default: PhaseGuide })));

const ProjectWorkspace = lazy(() => import('@src/components/ProjectWorkspace')
  .then(({ ProjectWorkspace }) => ({ default: ProjectWorkspace })));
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
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const lastHash = useRef(hash);
  const overview = page === '' || page === 'overview';
  const projectView = projectViews.find(({ id }) => id === section) ?? projectViews[0];
  const phase = phaseFromHash(hash);
  const labels: Record<string, [string, string]> = {
    overview: ['Overview', '#overview'],
    project: [projectView.label, '#project/' + projectView.id],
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
      setNotice({ text: success, error: false });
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

  return (
    <>
      <a href="#workspace-content" className="skip-link" onClick={(event) => {
        event.preventDefault();
        main.current?.focus();
        main.current?.scrollIntoView({ block: 'start' });
      }}>Skip to workspace</a>
      <div className="app-shell">
        <WorkspaceNavigation active={active} />
        <div className="shell-content">
          <header className="shell-topbar">
            <div className="shell-breadcrumb"><a href="#overview">Workspace</a><Icon name="chevron" size={15} /><span>{title}</span></div>
            <button className="shell-search" type="button" onClick={() => setSearchOpen(true)} aria-haspopup="dialog">
              <Icon name="search" size={18} /><span>Find a workflow</span><kbd aria-hidden="true">{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
          </header>
          <main ref={main} tabIndex={-1} className="shell-main" id="workspace-content" aria-label={title}>
            <Suspense fallback={<div className="view-loading" role="status">Loading {title.toLowerCase()}…</div>}>
              {overview ? <WorkspaceOverview state={state} /> :
                page === 'project' ? <ProjectWorkspace section={projectView.id} draftKind={detail} state={state} apply={apply}
                  onNotice={(text, error = false) => setNotice({ text, error })} /> :
                page === 'evaluations' ? <Evaluations key={section} suiteId={section ?? 'WORKSPACE'} /> :
                page === 'methodology' ? <Methodology section={section ?? 'WORKSPACE'} /> :
                page === 'plan' ? <PlanReference section={section ?? 'WORKSPACE'} contractId={detail} /> :
                page === 'studio' ? <StageWorkspace session={session} onSession={setSession} section={section}
                  onNotice={(text) => setNotice({ text, error: false })} /> :
                page === 'runtime' ? <RuntimeWorkspace session={session} onSession={setSession} section={section} onNotice={(text) => setNotice({ text, error: false })} /> :
                <PhaseGuide phase={phase} />}
            </Suspense>
          </main>
        </div>
      </div>
      <WorkspaceSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className="sr-only" aria-live="polite" aria-atomic="true">{notice && !notice.error ? notice.text : ''}</div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">{notice?.error ? notice.text : ''}</div>
      {notice && <div className="app-toast" data-error={notice.error}>
        <span className="toast-icon"><Icon name={notice.error ? 'info' : 'done'} size={19} /></span>
        <span>{notice.text}</span>
        <button type="button" className="icon-action" aria-label="Dismiss notification" onClick={() => {
          const focused = document.activeElement;
          setNotice(null);
          if (focused instanceof HTMLElement && focused.closest('.app-toast')) main.current?.focus({ preventScroll: true });
        }}><Icon name="close" size={17} /></button>
      </div>}
    </>
  );
}
