import { useId, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

interface PanelProps {
  /** The heading that stays visible when the panel folds away. */
  title: ReactNode;
  /** One line under the heading, for a panel that needs context while collapsed. */
  detail?: ReactNode;
  /** A badge or one quiet action, aligned with the heading. */
  aside?: ReactNode;
  children: ReactNode;
  /** Keep an existing heading id when surrounding markup already points at it. */
  headingId?: string;
  /** Surface and spacing classes, for example `work-card` or `understanding-panel`. */
  className?: string;
  /** Secondary or historical panels can start folded; primary content starts open. */
  defaultOpen?: boolean;
}

/**
 * One vertical panel with a heading button that folds it in place. Busy views
 * stack several of these so a person can keep the panel they are reading and
 * collapse the rest. The heading stays visible, so a folded panel still says
 * what it holds and how to open it.
 */
export function Panel({
  title, detail, aside, children, headingId, className, defaultOpen = true,
}: PanelProps) {
  const generated = useId();
  const id = headingId ?? 'panel-' + generated.replace(/[^\w-]/g, '');
  const bodyId = id + '-body';
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={className ? 'panel ' + className : 'panel'} aria-labelledby={id} data-open={open || undefined}>
      <header className="panel-head">
        <div className="panel-heading">
          <h2 className="panel-title" id={id}>
            <button type="button" className="panel-toggle" aria-expanded={open} aria-controls={bodyId}
              onClick={() => setOpen(!open)}>
              <Icon name="chevron" size={16} /><span>{title}</span>
            </button>
          </h2>
          {detail && <p className="panel-detail">{detail}</p>}
        </div>
        {aside && <div className="panel-aside">{aside}</div>}
      </header>
      <div className="panel-body" id={bodyId} hidden={!open}>{children}</div>
    </section>
  );
}
