import { useId, useRef, useState, type FormEvent } from 'react';
import type { StageView } from '@src/workflow/stage-http-contracts';

const humanize = (value: string) => value.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase());

/** The stage's AI collaborator: its responsibility, expected output and decision-critical questions. */
export function CollaboratorPanel({ view, canAnswer, draft, onDraft, onAnswer }: {
  view: StageView; canAnswer: boolean;
  draft: Record<string, string>; onDraft: (key: string, value: string) => void;
  onAnswer: (answers: { key: string; value: string }[]) => Promise<void>;
}) {
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const errorId = useId();
  const asking = canAnswer && view.execution.state === 'ACTIVE' && view.execution.reason === 'AWAITING_INPUT' && view.questions.length > 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const answers = view.questions
      .map(({ key }) => ({ key, value: (draft[key] ?? '').trim() }))
      .filter(({ value }) => value.length > 0);
    if (!answers.length) {
      setError('Answer at least one question, or cancel the run to continue later.');
      return;
    }
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      await onAnswer(answers);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The answers could not be saved.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <section className="work-card studio-collaborator" aria-labelledby={'studio-collab-' + view.stage}>
      <div className="work-heading">
        <div>
          <h2 id={'studio-collab-' + view.stage}>{view.collaborator.role}</h2>
          <p>{view.collaborator.objective}</p>
        </div>
      </div>
      <div className="work-content">
        <p className="studio-muted">{view.collaborator.interactionStyle}</p>
        <p className="studio-muted">
          Expected output: {view.collaborator.expectedArtifacts.map(humanize).join(', ')}.{' '}
          {view.generation.source === 'deterministic'
            ? 'Drafts come from deterministic templates; no language model is used.'
            : 'Drafts use ' + view.generation.provider + ' for synthesis sections only.'}
        </p>
        {asking && (
          <form className="studio-questions" onSubmit={submit} aria-describedby={error ? errorId : undefined}>
            <h3 className="studio-subhead">Questions that affect this document</h3>
            <fieldset className="fields" disabled={pending}>
              {view.questions.map((question) => (
                <label key={question.key} className="wide">
                  {question.prompt}{question.required ? '' : ' (optional)'}
                  <textarea name={question.key} rows={2} maxLength={4000}
                    value={draft[question.key] ?? ''} onChange={(event) => onDraft(question.key, event.target.value)} aria-describedby={error ? errorId : undefined} />
                </label>
              ))}
            </fieldset>
            <div className="work-actions">
              <button type="submit" className="work-primary" disabled={pending}>{pending ? 'Saving…' : 'Save answers'}</button>
            </div>
            {error && <p className="work-error" id={errorId} role="alert">{error}</p>}
            <p className="studio-muted">Unanswered questions are kept as explicit unknowns.</p>
          </form>
        )}
      </div>
    </section>
  );
}
