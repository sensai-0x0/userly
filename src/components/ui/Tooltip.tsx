import { cloneElement, useEffect, useId, useState, type PointerEvent, type ReactElement, type ReactNode } from 'react';
import { Icon } from './Icon';

type Placement = 'top' | 'bottom' | 'right';

/** Opens on hover or keyboard focus, closes on Escape, and stays reachable to screen readers. */
function useTipVisibility() {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const open = !dismissed && (hovered || focused || pinned);

  useEffect(() => {
    if (!open) return;
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { setDismissed(true); setPinned(false); }
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [open]);

  return {
    open,
    wrapper: {
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'touch') { setHovered(true); setDismissed(false); }
      },
      onPointerLeave: () => setHovered(false),
    },
    trigger: {
      onFocus: () => { setFocused(true); setDismissed(false); },
      onBlur: () => { setFocused(false); setPinned(false); },
      onClick: () => { setDismissed(false); setPinned(true); },
    },
  };
}

/** Wraps a focusable element and describes it with a short tooltip. */
export function Tooltip({ content, placement = 'top', children, className }: {
  content: ReactNode; placement?: Placement; children: ReactElement<Record<string, unknown>>; className?: string;
}) {
  const id = useId();
  const { open, wrapper, trigger } = useTipVisibility();
  const { onFocus, onBlur } = trigger;
  return (
    <span className={className ? 'tip-anchor ' + className : 'tip-anchor'} {...wrapper}>
      {cloneElement(children, { 'aria-describedby': id, onFocus, onBlur })}
      <span id={id} role="tooltip" className="tip-content" data-placement={placement} hidden={!open}>{content}</span>
    </span>
  );
}

/** An info button that explains nearby content. */
export function HelpTip({ label, children, placement = 'bottom' }: { label: string; children: ReactNode; placement?: Placement }) {
  const id = useId();
  const { open, wrapper, trigger } = useTipVisibility();
  return (
    <span className="help-tip tip-anchor" {...wrapper}>
      <button type="button" className="icon-action" aria-label={label} aria-describedby={id} {...trigger}>
        <Icon name="info" size={17} />
      </button>
      <span id={id} role="tooltip" className="tip-content" data-placement={placement} hidden={!open}>{children}</span>
    </span>
  );
}
