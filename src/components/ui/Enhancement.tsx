import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { Tooltip } from './Tooltip';

export function EnhancementButton({ action, busy, onEnhance }: { action: string; busy?: boolean; onEnhance: () => void }) {
  return (
    <Tooltip content={action + '. Keeps the original.'} placement="bottom">
      <button type="button" className="enhancement-button" aria-label={'Enhance with AI: ' + action}
        aria-disabled={busy || undefined} onClick={busy ? undefined : onEnhance}>
        <Icon name="wand" size={18} />
      </button>
    </Tooltip>
  );
}

export function EnhancementColumns({ original, transformed }: { original: ReactNode; transformed?: string }) {
  return (
    <div className="enhancement-columns">
      <div><p className="enhancement-label">Original</p>{original}</div>
      <div data-preview>
        <p className="enhancement-label">Transformed draft</p>
        {transformed && <p className="enhancement-text">{transformed}</p>}
      </div>
    </div>
  );
}
