import { useEffect, useRef, useState } from 'react';
import { phases } from '@src/planning';
import { projectName, type ProjectProgress, type Stage, type ToolId } from '@src/research/progress';
import type { Workspace } from '@src/research/workspace';
import { Icon, type IconName } from './ui/Icon';
import { StatusGlyph, statusLabels } from './ui/StatusGlyph';
import { Tooltip } from './ui/Tooltip';

export { Icon } from './ui/Icon';
export { HelpTip } from './ui/Tooltip';

export const projectViews = [
  { id: 'intake', label: 'Research intake', icon: 'intake', detail: 'Define the decision, audience, and study methods.' },
  { id: 'repository', label: 'Repository snapshot', icon: 'repo', detail: 'Pin a commit and connect a file to your journey.' },
  { id: 'graph', label: 'Evidence graph', icon: 'graph', detail: 'Trace the path from a product goal to evidence.' },
  { id: 'drafts', label: 'Research drafts', icon: 'drafts', detail: 'Prepare a survey, protocol, or decision memo.' },
  { id: 'validate', label: 'Evidence checks', icon: 'check', detail: 'Check a brief and its citations locally.' },
  { id: 'propagate', label: 'Change propagation', icon: 'cycle', detail: 'Push a change back and forward through every affected document.' },
] as const satisfies readonly { id: ToolId; label: string; icon: IconName; detail: string }[];

interface NavLink { href: string; label: string; icon: IconName; stage?: Stage }

const referenceLinks: readonly NavLink[] = [
  { href: '#G01', label: 'Research', icon: 'compass' },
  { href: '#methodology', label: 'Methodology', icon: 'book' },
  { href: '#plan', label: 'Plan', icon: 'list' },
  { href: '#evaluations', label: 'Evaluations', icon: 'flask' },
  { href: '#project/validate', label: 'Evidence checks', icon: 'check' },
];

const serviceLink: NavLink = { href: '#runtime', label: 'Workflow API', icon: 'server' };
const mapLink: NavLink = { href: '#map', label: 'Project map', icon: 'map' };
const studioLink: NavLink = { href: '#studio', label: 'Research studio', icon: 'spark' };

/** The stage whose status best describes each project tool. */
function toolStage(id: ToolId, progress: ProjectProgress): Stage | undefined {
  const find = (stageId: string) => progress.stages.find((stage) => stage.id === stageId);
  if (id === 'intake') return find('intake');
  if (id === 'repository') {
    const repository = find('repository');
    return repository?.status === 'done' ? find('journey') : repository;
  }
  if (id === 'drafts') return progress.next && progress.next.href.startsWith('#project/drafts') ? progress.next : undefined;
  return undefined;
}

export function WorkspaceNavigation({ active, state, progress, tools }: {
  active: string; state: Workspace; progress: ProjectProgress; tools: readonly ToolId[];
}) {
  const [expanded, setExpanded] = useState(false);
  const close = () => setExpanded(false);
  const projectLinks: NavLink[] = [
    { href: '#overview', label: 'Overview', icon: 'home' },
    studioLink,
    ...projectViews.filter(({ id }) => id !== 'validate' && tools.includes(id))
      .map(({ id, label, icon }) => ({ href: '#project/' + id, label, icon, stage: toolStage(id, progress) })),
  ];
  const hiddenTools = projectViews.filter(({ id }) => id !== 'validate' && !tools.includes(id));

  function link({ href, label, icon, stage }: NavLink) {
    const anchor = (
      <a href={href} aria-current={active === href ? 'page' : undefined} onClick={close}>
        <Icon name={icon} size={18} /><span>{label}</span>
        {stage && <StatusGlyph status={stage.status} size={12} />}
      </a>
    );
    return (
      <li key={href}>
        {stage ? <Tooltip placement="right" content={<><strong>{statusLabels[stage.status]}</strong>{stage.detail}</>}>{anchor}</Tooltip> : anchor}
      </li>
    );
  }

  return (
    <aside className="shell-sidebar">
      <div className="shell-brand-row">
        <a className="shell-brand" href="#overview" onClick={close}>
          <span className="shell-logo"><Icon name="brand" size={19} /></span><span>Userly</span>
        </a>
        <button className="mobile-menu icon-action" type="button" aria-expanded={expanded} aria-controls="workspace-navigation"
          aria-label={expanded ? 'Close navigation' : 'Open navigation'} onClick={() => setExpanded(!expanded)}>
          <Icon name={expanded ? 'close' : 'list'} />
        </button>
      </div>
      <nav id="workspace-navigation" className="shell-nav" aria-label="Workspace" data-expanded={expanded}>
        {progress.started && <ProjectSummary state={state} progress={progress} active={active} onNavigate={close} />}
        <p className="nav-group">{progress.started ? 'Project' : 'Get started'}</p>
        <ul>{projectLinks.map(link)}</ul>
        {hiddenTools.length > 0 && (
          <p className="nav-hint">{hiddenTools.map(({ label }) => label).join(' and ')} open once you frame the study.</p>
        )}
        <p className="nav-group">Library</p>
        <ul className="nav-library">{referenceLinks.map(link)}</ul>
        <ul className="shell-service">{link(serviceLink)}</ul>
      </nav>
    </aside>
  );
}

function ProjectSummary({ state, progress, active, onNavigate }: {
  state: Workspace; progress: ProjectProgress; active: string; onNavigate: () => void;
}) {
  const share = progress.total ? progress.settled / progress.total : 0;
  return (
    <section className="nav-project" aria-label="Current project">
      <div className="nav-project-name">
        <strong>{projectName(state)}</strong>
        <span>{progress.settled} of {progress.total} steps</span>
      </div>
      <div className="progress-track" role="img" aria-label={`${progress.settled} of ${progress.total} steps have inputs`}>
        <span style={{ transform: `scaleX(${share})` }} />
      </div>
      {progress.next && (
        <a className="nav-next" href={progress.next.href} onClick={onNavigate}
          aria-current={active === progress.next.href ? 'step' : undefined}>
          <StatusGlyph status="next" size={13} />
          <span><small>Up next</small>{progress.next.title}</span>
        </a>
      )}
      <a className="nav-map" href={mapLink.href} onClick={onNavigate} aria-current={active === mapLink.href ? 'page' : undefined}>
        <Icon name="map" size={16} /><span>{mapLink.label}</span>
      </a>
    </section>
  );
}

const choices: readonly NavLink[] = [
  { href: '#overview', label: 'Overview', icon: 'home' },
  mapLink,
  studioLink,
  ...projectViews.map(({ id, label, icon }) => ({ href: '#project/' + id, label, icon })),
  ...referenceLinks.filter(({ href }) => href !== '#project/validate'), serviceLink,
  ...phases.map((phase) => ({ href: '#' + phase.id, label: phase.name, icon: 'compass' as const })),
];

export function WorkspaceSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (open) {
      setQuery('');
      if (!dialog.current?.open) dialog.current?.showModal();
      input.current?.focus();
    } else if (dialog.current?.open) {
      dialog.current.close();
    }
  }, [open]);

  const terms = query.toLowerCase().trim().split(/\s+/);
  const results = choices.filter((choice) => terms.every((term) => (choice.label + ' ' + choice.href).toLowerCase().includes(term)));
  return (
    <dialog ref={dialog} className="switch-dialog" aria-labelledby="switch-heading" onClose={onClose}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <div className="switch-heading">
        <h2 id="switch-heading">Switch workflow</h2>
        <button type="button" className="icon-action" aria-label="Close workflow search" onClick={onClose}><Icon name="close" /></button>
      </div>
      <label className="switch-input">
        <Icon name="search" /><span className="sr-only">Find a workflow</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Search workflows…" ref={input} />
      </label>
      <p className="sr-only" aria-live="polite">{results.length} workflows found</p>
      {results.length ? <ul>{results.map(({ href, label, icon }) => (
        <li key={href}><a href={href} onClick={onClose}><Icon name={icon} size={18} />{label}<Icon name="chevron" size={15} /></a></li>
      ))}</ul> : <p className="switch-empty">No workflows match your search.</p>}
    </dialog>
  );
}

export function PhaseLinks({ selected }: { selected?: string }) {
  return (
    <nav className="phase-links" aria-label="Research phases">
      {phases.map(({ id, name, scope }) => (
        <a key={id} href={'#' + id} aria-current={selected === id ? 'page' : undefined} aria-label={id + ' ' + name}>
          <span className="phase-index">{id}</span><span>{name}</span>
          {scope === 'Post-POC' && <small>Post-POC</small>}
          <Icon name="chevron" size={16} />
        </a>
      ))}
    </nav>
  );
}
