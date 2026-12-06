import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { phases } from '@src/planning';

const glyphs = {
  brand: 'M4 5.5 12 2l8 3.5v12L12 22l-8-4.5z M4 5.5l8 4 8-4 M12 9.5V22 M8 7.5l8-3.5',
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  intake: 'M7 3h7l4 4v14H6V3z M14 3v5h4 M9 12h6 M9 16h6',
  repo: 'M4 5h6l2 2h8v12H4z M9 11l-2 2 2 2 M15 11l2 2-2 2',
  graph: 'M7 8l8 3 M7 16l8-3 M6 9v6 M4 5h4v4H4z M4 15h4v4H4z M15 10h5v5h-5z',
  drafts: 'm5 15-1 5 5-1L21 7l-4-4z M14 6l4 4 M12 20h8',
  check: 'M12 3 4 6v6c0 4 3 7 8 9 5-2 8-5 8-9V6z M8 12l3 3 5-6',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M16 8l-2 6-6 2 2-6z',
  book: 'M12 6c-2-2-5-2-9-2v15c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2v15',
  flask: 'M9 3h6 M10 3v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3 M7 16h10',
  list: 'M4 6h16 M4 12h16 M4 18h16',
  server: 'M4 4h16v7H4z M4 13h16v7H4z M7 7.5h.01 M7 16.5h.01 M11 7.5h5 M11 16.5h5',
  search: 'M15.5 10a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0z M14 14l5.5 5.5',
  arrow: 'M4 12h15 M13 6l6 6-6 6',
  chevron: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12 M18 6 6 18',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M12 11v5 M12 8h.01',
  done: 'm5 12 4 4L19 6',
  spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  cycle: 'M4 12a8 8 0 0 1 14-5.3 M20 3v4h-4 M20 12a8 8 0 0 1-14 5.3 M4 21v-4h4',
} as const;

type IconName = keyof typeof glyphs;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]} /></svg>;
}

export const projectViews = [
  { id: 'intake', label: 'Research intake', icon: 'intake', detail: 'Define the decision, audience, and study methods.' },
  { id: 'repository', label: 'Repository snapshot', icon: 'repo', detail: 'Pin a commit and connect a file to your journey.' },
  { id: 'graph', label: 'Evidence graph', icon: 'graph', detail: 'Trace the path from a product goal to evidence.' },
  { id: 'drafts', label: 'Research drafts', icon: 'drafts', detail: 'Prepare a survey, protocol, or decision memo.' },
  { id: 'validate', label: 'Evidence checks', icon: 'check', detail: 'Check a brief and its citations locally.' },
  { id: 'propagate', label: 'Change propagation', icon: 'cycle', detail: 'Push a change back and forward through every affected document.' },
] as const;

const primaryLinks = [
  { href: '#overview', label: 'Overview', icon: 'home' },
  { href: '#studio', label: 'Research studio', icon: 'spark' },
  ...projectViews.map(({ id, label, icon }) => ({ href: '#project/' + id, label, icon })),
] as const;

const referenceLinks = [
  { href: '#G01', label: 'Research', icon: 'compass' },
  { href: '#methodology', label: 'Methodology', icon: 'book' },
  { href: '#plan', label: 'Plan', icon: 'list' },
  { href: '#evaluations', label: 'Evaluations', icon: 'flask' },
] as const;

const serviceLink = { href: '#runtime', label: 'Workflow API', icon: 'server' } as const;

export function WorkspaceNavigation({ active }: { active: string }) {
  const [expanded, setExpanded] = useState(false);
  function link({ href, label, icon }: { href: string; label: string; icon: IconName }) {
    return (
      <li key={href}><a href={href} aria-current={active === href ? 'page' : undefined} onClick={() => setExpanded(false)}>
        <Icon name={icon} size={18} /><span>{label}</span>
      </a></li>
    );
  }
  return (
    <aside className="shell-sidebar">
      <div className="shell-brand-row">
        <a className="shell-brand" href="#overview" onClick={() => setExpanded(false)}>
          <span className="shell-logo"><Icon name="brand" size={20} /></span><span>Userly</span>
        </a>
        <button className="mobile-menu icon-action" type="button" aria-expanded={expanded} aria-controls="workspace-navigation"
          aria-label={expanded ? 'Close navigation' : 'Open navigation'} onClick={() => setExpanded(!expanded)}>
          <Icon name={expanded ? 'close' : 'list'} />
        </button>
      </div>
      <nav id="workspace-navigation" className="shell-nav" aria-label="Workspace" data-expanded={expanded}>
        <p>Workspace</p>
        <ul>{primaryLinks.map(link)}</ul>
        <p>Research library</p>
        <ul>{referenceLinks.map(link)}</ul>
        <ul className="shell-service">{link(serviceLink)}</ul>
      </nav>
    </aside>
  );
}

const choices = [
  ...primaryLinks, ...referenceLinks, serviceLink,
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
    <dialog ref={dialog} className="switch-dialog" aria-labelledby="switch-heading" onClose={onClose}>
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
        <li key={label}><a href={href} onClick={onClose}><Icon name={icon} size={18} />{label}<Icon name="chevron" size={15} /></a></li>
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

export function HelpTip({ label, children }: { label: string; children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const open = !dismissed && (visible || hovered || focused);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDismissed(true);
        setVisible(false);
      }
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [open]);
  return (
    <span className="help-tip" onPointerEnter={(event) => {
      if (event.pointerType !== 'touch') { setHovered(true); setDismissed(false); }
    }} onPointerLeave={() => setHovered(false)}>
      <button type="button" className="icon-action" aria-label={label} aria-describedby={id}
        onFocus={() => { setFocused(true); setDismissed(false); }}
        onBlur={() => { setFocused(false); setVisible(false); }}
        onClick={() => { setDismissed(false); setVisible(true); }}>
        <Icon name="info" size={18} />
      </button>
      <span id={id} role="tooltip" className="tip-content" hidden={!open}>{children}</span>
    </span>
  );
}
