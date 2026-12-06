import { lifecycleSummary } from '@src/research/lifecycle-map';
import type { ProjectProgress } from '@src/research/progress';
import { Icon } from './ui/Icon';
import { StatusGlyph, statusLabels } from './ui/StatusGlyph';

/**
 * Studio workspace: the study as one lifecycle (Frame → Learn) with a single
 * obvious next action. Opening it never starts work.
 */
export function StudioHome({ progress }: { progress: ProjectProgress }) {
  const summary = lifecycleSummary(progress);
  const { next } = progress;
  return (
    <div className="studio-home">
      <header className="view-heading">
        <span className="view-icon"><Icon name="spark" size={22} /></span>
        <div>
          <h1>Studio</h1>
          <p>Frame one product decision, pin the code behind it and draft research that traces back to evidence.</p>
        </div>
      </header>

      {next ? (
        <section className="focus-card" aria-labelledby="studio-next-heading">
          <span className="focus-eyebrow"><StatusGlyph status="next" size={13} />{statusLabels.next}<span className="focus-gate">{next.gate}</span></span>
          <h2 id="studio-next-heading">{next.title}</h2>
          <p>{next.summary}</p>
          {next.stale && <p className="focus-warning"><Icon name="refresh" size={15} />{next.detail}</p>}
          <a className="button-primary" href={next.href}>{next.action}</a>
        </section>
      ) : (
        <section className="focus-card" aria-labelledby="studio-next-heading">
          <h2 id="studio-next-heading">Every proof-of-concept step has a draft</h2>
          <p>Drafts are plans, not evidence. Review them with participant evidence before any gate can pass.</p>
          <a className="button-primary" href="#studio/artifacts">Review drafts</a>
        </section>
      )}

      <section aria-labelledby="lifecycle-heading">
        <h2 id="lifecycle-heading" className="area-subhead">Research lifecycle</h2>
        <ol className="lifecycle-list">
          {summary.map(({ step, status, stages, settled, href, stale }) => (
            <li key={step.id} data-status={status}>
              <StatusGlyph status={status} size={14} />
              <div className="lifecycle-copy">
                <a href={href} className="lifecycle-link">
                  {step.label}<span className="sr-only">, {statusLabels[status]}</span>
                </a>
                <p>{step.question}</p>
              </div>
              <span className="lifecycle-meta">
                {stale ? <span className="lifecycle-stale"><Icon name="refresh" size={13} />Inputs changed</span>
                  : `${settled} of ${stages.length} saved`}
              </span>
            </li>
          ))}
        </ol>
        <details className="work-details studio-docs">
          <summary>Documentation stages</summary>
          <p className="area-note">Long-form documentation for each step, drafted with a stage collaborator. It needs the workflow service. Everything above stays in this browser.</p>
          <ul className="studio-docs-links">
            {summary.map(({ step }) => <li key={step.id}><a href={'#studio/' + step.studioStage}>{step.label} documentation</a></li>)}
          </ul>
        </details>
      </section>
    </div>
  );
}
