import type { LifecycleStage } from '@src/workflow/lifecycle';
import type { StageView } from '@src/workflow/stage-http-contracts';
import { displayStage } from './view-model';

/** Stage list with state badges. Selecting a stage only navigates; it never starts a run. */
export function LifecycleNav({ stages, selected }: { stages: readonly StageView[]; selected: LifecycleStage }) {
  return (
    <nav className="studio-nav" aria-label="Research lifecycle">
      <ol>
        {stages.map((stage, index) => {
          const display = displayStage(stage);
          const current = stage.stage === selected;
          return (
            <li key={stage.stage}>
              {/* The badge text is part of the link name, so it is not also attached as a description. */}
              <a href={'#studio/' + stage.stage} aria-current={current ? 'page' : undefined}>
                <span className="studio-step" aria-hidden="true">{index + 1}</span>
                <span className="studio-nav-label">{stage.label}</span>
                <span className="studio-badge" data-badge={display.badge} id={'studio-badge-' + stage.stage}>
                  {display.badgeLabel}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
