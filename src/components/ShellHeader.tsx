import { areaLabels, routeTitle, type Route } from '@src/routes';
import type { ProjectProgress } from '@src/research/progress';
import { Icon } from './ui/Icon';
import { StatusGlyph } from './ui/StatusGlyph';
import { Tooltip } from './ui/Tooltip';

const shortcut = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

/** Breadcrumb (area › view), a next-step cue once a project exists, and unified search. */
export function ShellHeader({ route, progress, onSearch }: {
  route: Route; progress: ProjectProgress; onSearch: () => void;
}) {
  const home = route.area === 'home';
  const { next } = progress;
  const here = '#' + route.hash;
  // Home and the Studio workspace already lead with the next step, so the pill would repeat it.
  const leadsWithNext = home || (route.area === 'studio' && route.view === 'workspace');
  const showNext = progress.started && next && next.href !== here && !leadsWithNext;
  const title = routeTitle(route);
  const areaTitle = areaLabels[route.area];
  return (
    <header className="shell-topbar">
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <a href="#home">Home</a>
        {!home && title !== areaTitle && <><Icon name="chevron" size={14} /><a href={'#' + route.area}>{areaTitle}</a></>}
        {!home && <><Icon name="chevron" size={14} /><span aria-current="page">{title}</span></>}
      </nav>
      <div className="topbar-actions">
        {showNext && (
          <Tooltip placement="bottom" content={next.summary}>
            <a className="topbar-next" href={next.href}>
              <StatusGlyph status="next" size={12} /><span>Next: {next.title}</span>
            </a>
          </Tooltip>
        )}
        <button className="shell-search" type="button" onClick={onSearch} aria-haspopup="dialog">
          <Icon name="search" size={17} /><span>Search</span><kbd aria-hidden="true">{shortcut}</kbd>
        </button>
      </div>
    </header>
  );
}
