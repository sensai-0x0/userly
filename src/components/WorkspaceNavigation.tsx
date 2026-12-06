import { useState } from 'react';
import { phases } from '@src/planning';
import { primaryAreas, supportAreas, type AreaItem } from '@src/navigation';
import type { ProjectProgress } from '@src/research/progress';
import type { RuntimeSession } from '@src/research/runtime-client';
import type { Workspace } from '@src/research/workspace';
import { resolveRoute, type Area } from '@src/routes';
import { ProjectSwitcher } from './ProjectSwitcher';
import { Icon } from './ui/Icon';
import { StatusGlyph } from './ui/StatusGlyph';

export { Icon } from './ui/Icon';
export { HelpTip } from './ui/Tooltip';
export { projectViews } from '@src/navigation';

/** Calm sidebar: project context, five work areas, then Library and Settings. */
export function WorkspaceNavigation({ area, state, progress, session }: {
  area: Area; state: Workspace; progress: ProjectProgress; session: RuntimeSession | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const close = () => setExpanded(false);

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
    <aside className="shell-sidebar">
      <div className="shell-brand-row">
        <a className="shell-brand" href="#home" onClick={close}>
          <span className="shell-logo"><Icon name="brand" size={19} /></span><span>Userly</span>
        </a>
        <button className="mobile-menu icon-action" type="button" aria-expanded={expanded} aria-controls="workspace-navigation"
          aria-label={expanded ? 'Close navigation' : 'Open navigation'} onClick={() => setExpanded(!expanded)}>
          <Icon name={expanded ? 'close' : 'list'} />
        </button>
      </div>
      {/* The project switcher stays visible at every width; only the area links collapse on phones. */}
      <ProjectSwitcher state={state} progress={progress} session={session} onNavigate={close} />
      <nav id="workspace-navigation" className="shell-nav" aria-label="Workspace" data-expanded={expanded}>
        <ul className="nav-areas">{primaryAreas.map(link)}</ul>
        <ul className="nav-support">{supportAreas.map(link)}</ul>
      </nav>
    </aside>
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
