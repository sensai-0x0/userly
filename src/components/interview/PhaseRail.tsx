import type { CSSProperties } from 'react';
import type { RailItem } from '@src/research/interview';

/**
 * The six phases across the top. Each shows how settled it is. A phase that a later phase has
 * updated glows until the update is reviewed; the very first time, it also says "updated" with a
 * small arrow. Once every update is resolved, a calm dot remains.
 */
export function PhaseRail({ items, connecting = false }: { items: readonly RailItem[]; connecting?: boolean }) {
  return (
    <nav className="phase-rail" aria-label="Interview phases">
      <ol>
        {items.map((item) => (
          <li key={item.stage}>
            <a href={'#studio/interview/' + item.stage} aria-current={item.current ? 'step' : undefined}
              data-indicator={item.indicator} data-complete={item.complete || undefined}
              style={{ '--settled': item.confidence } as CSSProperties}>
              <span className="rail-label">{item.label}</span>
              <span className="rail-meter" aria-hidden="true"><span /></span>
              {item.indicator === 'glow-first' && <span className="rail-updated" aria-hidden="true"><span className="rail-arrow">↖</span> updated</span>}
              {item.indicator === 'resolved' && <span className="rail-dot" aria-hidden="true" />}
              <span className="sr-only">, {item.description}</span>
            </a>
          </li>
        ))}
        <li>
          <a href="#studio/interview/connect" className="rail-connect" aria-current={connecting ? 'step' : undefined}>
            <span className="rail-label">Connect tools</span>
            <span className="rail-note">Last step</span>
          </a>
        </li>
      </ol>
    </nav>
  );
}
