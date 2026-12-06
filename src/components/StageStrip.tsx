import type { ProjectProgress } from '@src/research/progress';
import { StatusGlyph, statusLabels } from './ui/StatusGlyph';
import { Tooltip } from './ui/Tooltip';

const sectionStages: Record<string, readonly string[]> = {
  intake: ['intake'],
  repository: ['repository', 'journey'],
  // Research drafts list every artifact with its status in the library, so no strip is repeated there.
};

/** Shows where the steps handled in this view stand, so progress is visible where the work happens. */
export function StageStrip({ section, progress }: { section: string; progress: ProjectProgress }) {
  const ids = sectionStages[section];
  if (!ids) return null;
  const stages = progress.stages.filter((stage) => ids.includes(stage.id));
  const current = typeof window === 'undefined' ? '' : window.location.hash;
  return (
    <ol className="stage-strip" aria-label="Steps in this view">
      {stages.map((stage) => (
        <li key={stage.id} data-status={stage.status}>
          <Tooltip placement="bottom" content={<><strong>{statusLabels[stage.status]}</strong>{stage.detail}</>}>
            <a href={stage.href} aria-current={stage.href === current && ids.length > 2 ? 'step' : undefined}>
              <StatusGlyph status={stage.status} size={12} />
              <span>{stage.title}</span>
              <span className="sr-only">, {statusLabels[stage.status]}</span>
            </a>
          </Tooltip>
        </li>
      ))}
    </ol>
  );
}
