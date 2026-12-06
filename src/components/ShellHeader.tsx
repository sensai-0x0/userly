import { projectName, type ProjectProgress } from '@src/research/progress';
import type { Workspace } from '@src/research/workspace';
import { Icon } from './ui/Icon';
import { StatusGlyph } from './ui/StatusGlyph';
import { Tooltip } from './ui/Tooltip';

const shortcut = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

/** The header gains project context and a next-step cue only once a project exists. */
export function ShellHeader({ title, hash, state, progress, onSearch }: {
  title: string; hash: string; state: Workspace; progress: ProjectProgress; onSearch: () => void;
}) {
  const home = hash === '' || hash === '#' || hash === '#overview';
  const { next } = progress;
  const showNext = progress.started && next && next.href !== hash && !home;
  return (
    <header className="shell-topbar">
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <a href="#overview">{progress.started ? projectName(state) : 'Workspace'}</a>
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
        {progress.started && hash !== '#map' && (
          <Tooltip placement="bottom" content="See every step from survey through to development.">
            <a className="topbar-map icon-action" href="#map" aria-label="Open project map"><Icon name="map" size={18} /></a>
          </Tooltip>
        )}
        <button className="shell-search" type="button" onClick={onSearch} aria-haspopup="dialog">
          <Icon name="search" size={17} /><span>Find a workflow</span><kbd aria-hidden="true">{shortcut}</kbd>
        </button>
      </div>
    </header>
  );
}
