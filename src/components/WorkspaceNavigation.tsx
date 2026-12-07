import { useEffect, useRef, useState } from 'react';
import { phases } from '@src/planning';
import { primaryAreas, supportAreas, type AreaItem } from '@src/navigation';
import type { ProjectProgress } from '@src/research/progress';
import type { RuntimeSession } from '@src/research/runtime-client';
import type { Workspace } from '@src/research/workspace';
import { resolveRoute, type Area } from '@src/routes';
import { ProjectSwitcher } from './ProjectSwitcher';
import { Icon } from './ui/Icon';
import { StatusGlyph } from './ui/StatusGlyph';
import { Tooltip } from './ui/Tooltip';

export { Icon } from './ui/Icon';
export { HelpTip } from './ui/Tooltip';
export { projectViews } from '@src/navigation';

const narrowQuery = '(max-width: 850px)';

/**
 * Floating sidebar: project context, five work areas, then Library and Settings.
 * It folds away to a slim edge handle, which stays visible with a tooltip so
 * the navigation can always be brought back. The choice is owned by App, so
 * the content can make room for the sidebar and remember the preference.
 */
export function WorkspaceNavigation({ area, state, progress, session, open, onOpenChange }: {
  area: Area; state: Workspace; progress: ProjectProgress; session: RuntimeSession | null;
  open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const handle = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const [narrow, setNarrow] = useState(() => window.matchMedia(narrowQuery).matches);
  const wasNarrow = useRef(narrow);

  // A resize can turn the sidebar from a rail into a drawer; the layout follows it.
  useEffect(() => {
    const query = window.matchMedia(narrowQuery);
    const update = () => setNarrow(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  // Shrinking the window folds the rail rather than opening a drawer over the page.
  useEffect(() => {
    if (narrow && !wasNarrow.current) onOpenChange(false);
    wasNarrow.current = narrow;
  }, [narrow, onOpenChange]);

  const focusHandle = () => requestAnimationFrame(() => handle.current?.focus());

  // On phones the sidebar is a drawer: the page behind it does not scroll.
  useEffect(() => {
    if (!open || !narrow) return;
    const { body } = document;
    body.classList.add('nav-locked');
    return () => body.classList.remove('nav-locked');
  }, [open, narrow]);

  // Escape closes an open sidebar; on phones Tab stays inside the drawer.
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      const inside = sidebar.current?.contains(document.activeElement) ?? false;
      if (event.key === 'Escape' && (narrow || inside)) {
        event.preventDefault();
        onOpenChange(false);
        focusHandle();
        return;
      }
      if (event.key !== 'Tab' || !narrow || !sidebar.current) return;
      const focusable = [...sidebar.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, narrow, onOpenChange]);

  // Following a link closes the drawer; on a wide screen the sidebar stays put.
  function close() {
    if (!narrow) return;
    const inside = sidebar.current?.contains(document.activeElement) ?? false;
    onOpenChange(false);
    if (inside) focusHandle();
  }

  function link(item: AreaItem) {
    const current = area === item.area;
    const nextHere = progress.started && progress.next !== undefined && resolveRoute(progress.next.href).area === item.area && item.area !== 'home';
    return (
      <li key={item.href}>
        <a href={item.href} aria-current={current ? 'page' : undefined} onClick={close}>
          <Icon name={item.icon} size={18} /><span>{item.label}</span>
          {nextHere && <><StatusGlyph status="next" size={12} /><span className="sr-only">, has the next step</span></>}
        </a>
      </li>
    );
  }

  return (
    <>
      {!open && (
        <Tooltip className="shell-rail-anchor" content="Show navigation" placement="right">
          <button ref={handle} type="button" className="shell-rail-toggle" aria-expanded={false}
            aria-controls="workspace-sidebar" aria-label="Open navigation" onClick={() => onOpenChange(true)}>
            <Icon name="chevron" size={16} />
          </button>
        </Tooltip>
      )}
      <div className="shell-scrim" aria-hidden="true" data-open={open || undefined} onClick={() => onOpenChange(false)} />
      <aside ref={sidebar} className="shell-sidebar" id="workspace-sidebar" data-collapsed={!open || undefined} inert={!open}>
        <div className="shell-brand-row">
          <a className="shell-brand" href="#home" onClick={close}>
            <span className="shell-logo"><Icon name="brand" size={19} /></span><span>Userly</span>
          </a>
          <Tooltip placement="bottom" content="Hide navigation">
            <button type="button" className="icon-action shell-sidebar-close" aria-expanded={open}
              aria-controls="workspace-sidebar" aria-label="Close navigation"
              onClick={() => { onOpenChange(false); focusHandle(); }}>
              <Icon name="chevron" size={16} />
            </button>
          </Tooltip>
        </div>
        {/* The project switcher stays visible whenever the sidebar is open, at every width. */}
        <ProjectSwitcher state={state} progress={progress} session={session} onNavigate={close} />
        <nav id="workspace-navigation" className="shell-nav" aria-label="Workspace">
          <ul className="nav-areas">{primaryAreas.map(link)}</ul>
          <ul className="nav-support">{supportAreas.map(link)}</ul>
        </nav>
      </aside>
    </>
  );
}

export function PhaseLinks({ selected }: { selected?: string }) {
  return (
    <nav className="phase-links" aria-label="Research phases">
      {phases.map(({ id, name, scope }) => (
        <a key={id} href={'#library/' + id} aria-current={selected === id ? 'page' : undefined}>
          <span className="phase-index">{id}</span><span className="sr-only"> </span><span>{name}</span>
          {scope === 'Post-POC' && <small><span className="sr-only">, </span>Post-POC</small>}
          <Icon name="chevron" size={16} />
        </a>
      ))}
    </nav>
  );
}
