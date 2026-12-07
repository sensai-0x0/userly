import { useId } from 'react';
import type { PrincipalRole } from '@src/workflow/machine';
import type { RunRecord } from '@src/workflow/runs';
import type { StageView } from '@src/workflow/stage-http-contracts';
import { actionLabel, displayStage, readinessNotes, recoveryOf, type ActionId } from './view-model';

const humanize = (value: string) => value.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase());

function Actions({ view, role, pending, error, onAction }: {
  view: StageView; role: PrincipalRole; pending: ActionId | null; error: string; onAction: (action: ActionId) => void;
}) {
  const errorId = useId();
  const display = displayStage(view);
  const actions = display.actions.filter((action) =>
    action === 'export' || (action === 'approve' ? role === 'reviewer' : role === 'author'));
  if (!actions.length && !error) return null;
  return (
    <>
      <div className="work-actions" role="group" aria-label={view.label + ' actions'} aria-describedby={error ? errorId : undefined}>
        {actions.map((action) => (
          <button key={action} type="button" className={action === actions.find((item) => item !== 'export') ? 'work-primary' : undefined}
            disabled={pending !== null} aria-describedby={error ? errorId : undefined} onClick={() => onAction(action)}>
            {pending === action ? 'Working…' : actionLabel[action]}
          </button>
        ))}
      </div>
      {error && <p className="work-error" id={errorId} role="alert" tabIndex={-1} ref={focusOnMount}>{error}</p>}
    </>
  );
}

/** A failed action replaces nothing on screen, so move focus to its error message. */
function focusOnMount(element: HTMLElement | null) {
  element?.focus({ preventScroll: false });
}

function Deliverables({ view }: { view: StageView }) {
  return (
    <ul className="studio-list">
      {view.collaborator.expectedArtifacts.map((artifact) => <li key={artifact}>{humanize(artifact)}</li>)}
    </ul>
  );
}

function InactiveBody({ view }: { view: StageView }) {
  return (
    <>
      <p>{view.summary}</p>
      <dl className="studio-facts">
        <div><dt>Prerequisites</dt><dd>{view.prerequisites.met ? 'Satisfied' :
          'Finish first: ' + view.prerequisites.missing.map(humanize).join(', ')}</dd></div>
        <div><dt>Existing documentation</dt><dd>{view.document
          ? view.document.title + ', revision ' + view.document.revision : 'None yet'}</dd></div>
        <div><dt>Research phases</dt><dd>{view.phases.map(humanize).join(', ')} · {view.gates.join(', ')}</dd></div>
      </dl>
      <h3 className="studio-subhead">Deliverables</h3>
      <Deliverables view={view} />
      <p className="work-note">Nothing runs until you start it. Opening this stage never calls a model.</p>
    </>
  );
}

const stepLabel: Record<RunRecord['steps'][number]['step'], string> = {
  checkpoint: 'Saved a checkpoint', gather_context: 'Gathered project context', generate: 'Drafted sections',
  validate: 'Validated the draft', repair: 'Repaired invalid sections', persist: 'Saved the document',
  complete: 'Finished', retry_wait: 'Waiting before a retry',
};

/** What the collaborator is doing, with what, and what the user can change (base.md §16). */
function ActiveBody({ view, run, facts }: { view: StageView; run: RunRecord | null; facts: readonly string[] }) {
  const display = displayStage(view);
  const last = run?.steps.at(-1);
  return (
    <>
      <p className="studio-progress" data-busy={display.busy}>
        {display.busy && <span className="studio-pulse" aria-hidden="true" />}{display.status}
      </p>
      <dl className="studio-facts">
        <dt>Last recorded step</dt><dd>{last ? stepLabel[last.step] + (last.outcome === 'failed' ? ' (failed)' : '') : 'No step reported yet'}</dd>
        <dt>Drafting with</dt>
        <dd>{view.generation.source === 'deterministic' ? 'Deterministic templates (no language model)' : view.generation.provider}</dd>
        <dt>Working from</dt>
        <dd>{facts.length ? facts.length + ' project facts: ' + facts.map(humanize).join(', ') : 'No project facts yet'}</dd>
      </dl>
      <p className="work-note">
        {view.document ? 'The last saved revision is ' + view.document.revision + '. ' : ''}
        You can cancel at any time and keep saved work, or change facts in the context panel.
      </p>
    </>
  );
}

function FinishedBody({ view }: { view: StageView }) {
  return (
    <>
      {view.document && <p>{view.document.title} · revision {view.document.revision} · validation {view.document.validation}.</p>}
      <h3 className="studio-subhead">Evidence limitations</h3>
      <ul className="studio-list">{readinessNotes(view).map((note) => <li key={note}>{note}</li>)}</ul>
      <p className="work-note">Later stages inherit this validated documentation. Nothing new is generated when you open it.</p>
    </>
  );
}

function ErrorBody({ view }: { view: StageView }) {
  const recovery = recoveryOf(view);
  return (
    <>
      <p>{recovery.message}</p>
      <dl className="studio-facts">
        <div><dt>Affected operation</dt><dd>Documentation run for {view.label}</dd></div>
        <div><dt>Recoverable</dt><dd>{recovery.recoverable ? 'Yes, it can be retried' : 'Not automatically'}</dd></div>
        <div><dt>Last saved checkpoint</dt><dd>{recovery.checkpointRevision === null
          ? 'No document revision yet' : 'Revision ' + recovery.checkpointRevision}</dd></div>
        <div><dt>What to do</dt><dd>{recovery.action}</dd></div>
      </dl>
      {recovery.code && (
        <details className="work-details">
          <summary>Technical details</summary>
          <p>Code <code>{recovery.code}</code> · attempt {view.execution.attempts} · state revision {view.execution.revision}</p>
        </details>
      )}
    </>
  );
}

/** One view per execution state; a pure function of the stage view. */
export function StageStateView({ view, role, pending, error, onAction, run = null, facts = [] }: {
  view: StageView; role: PrincipalRole; pending: ActionId | null; error: string; onAction: (action: ActionId) => void;
  run?: RunRecord | null; facts?: readonly string[];
}) {
  const display = displayStage(view);
  const headingId = 'studio-state-' + view.stage;
  return (
    <section className="work-card studio-state" data-tone={display.tone} aria-labelledby={headingId}>
      <div className="work-heading">
        <div>
          <h2 id={headingId} tabIndex={-1} className="studio-focus-target">{display.headline}</h2>
          <p>{display.status}</p>
        </div>
        <span className="studio-badge" data-badge={display.badge}>{display.badgeLabel}</span>
      </div>
      <div className="work-content">
        {view.execution.state === 'INACTIVE' && <InactiveBody view={view} />}
        {view.execution.state === 'ACTIVE' && <ActiveBody view={view} run={run} facts={facts} />}
        {view.execution.state === 'FINISHED' && <FinishedBody view={view} />}
        {view.execution.state === 'ERROR' && <ErrorBody view={view} />}
        <Actions view={view} role={role} pending={pending} error={error} onAction={onAction} />
      </div>
    </section>
  );
}
