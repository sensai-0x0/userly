import type { StageStatus } from '@src/research/progress';
import { Icon, type IconName } from './Icon';

export const statusLabels: Record<StageStatus, string> = {
  done: 'Inputs saved',
  drafted: 'Drafted, awaiting evidence',
  next: 'Up next',
  ready: 'Ready to start',
  waiting: 'Waiting on earlier steps',
  blocked: 'After the proof of concept',
};

/** Compact labels for tight spaces; the full label stays in the accessible name. */
export const statusShortLabels: Record<StageStatus, string> = {
  done: 'Saved', drafted: 'Drafted', next: 'Up next', ready: 'Ready', waiting: 'Waiting', blocked: 'Later',
};

const glyphs: Record<StageStatus, IconName> = {
  done: 'done', drafted: 'drafts', next: 'target', ready: 'ring', waiting: 'clock', blocked: 'lock',
};

/** Status is carried by shape and label as well as colour. */
export function StatusGlyph({ status, size = 14 }: { status: StageStatus; size?: number }) {
  return (
    <span className="status-glyph" data-status={status} aria-hidden="true">
      <Icon name={glyphs[status]} size={size} />
    </span>
  );
}
