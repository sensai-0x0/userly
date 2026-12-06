import { useEffect, useId, useRef, useState } from 'react';
import { projectName, type ProjectProgress } from '@src/research/progress';
import type { RuntimeSession } from '@src/research/runtime-client';
import type { Workspace } from '@src/research/workspace';
import { Icon } from './ui/Icon';

/**
 * Current project and the projects you can switch to. The browser draft and an
 * authoritative workflow project are listed separately and never merged: no
 * migration contract exists between them (audit decision P0-3).
 */
export function ProjectSwitcher({ state, progress, session, onNavigate }: {
  state: Workspace; progress: ProjectProgress; session: RuntimeSession | null; onNavigate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof PointerEvent && root.current?.contains(event.target as Node)) return;
      setOpen(false);
      if (event instanceof KeyboardEvent) root.current?.querySelector<HTMLButtonElement>('.switcher-toggle')?.focus();
    };
    window.addEventListener('keydown', dismiss);
    window.addEventListener('pointerdown', dismiss);
    return () => {
      window.removeEventListener('keydown', dismiss);
      window.removeEventListener('pointerdown', dismiss);
    };
  }, [open]);

  if (!progress.started && !session) return null;
  const share = progress.total ? progress.settled / progress.total : 0;
  const navigate = () => { setOpen(false); onNavigate(); };

  return (
    <section className="nav-project" aria-label="Current project" ref={root}>
      <button type="button" className="switcher-toggle" aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(!open)}>
        <span className="nav-project-name">
          <strong>{progress.started ? projectName(state) : 'No browser study'}</strong>
          <span>{progress.started ? `${progress.settled} of ${progress.total} steps` : 'Not started'}</span>
        </span>
        <Icon name="chevron" size={15} />
        <span className="sr-only">, switch project</span>
      </button>
      {open && (
        <ul id={menuId} className="switcher-menu" aria-label="Projects">
          <li>
            <a href="#home" onClick={navigate} aria-current={progress.started ? 'true' : undefined}>
              <Icon name="drafts" size={16} />
              <span><strong>{progress.started ? projectName(state) : 'Start a browser study'}</strong><small>Browser draft, stored on this device</small></span>
            </a>
          </li>
          <li>
            <a href="#settings/workflow" onClick={navigate}>
              <Icon name="server" size={16} />
              <span>
                <strong>{session ? session.projectId : 'Connect a workflow project'}</strong>
                <small>{session ? 'Authoritative record, connected' : 'Authoritative records need the workflow service'}</small>
              </span>
            </a>
          </li>
        </ul>
      )}
      {progress.started && (
        <div className="progress-track" role="img" aria-label={`${progress.settled} of ${progress.total} steps have inputs`}>
          <span style={{ transform: `scaleX(${share})` }} />
        </div>
      )}
    </section>
  );
}
