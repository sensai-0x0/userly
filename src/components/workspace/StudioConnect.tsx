import { useId, useState, type FormEvent } from 'react';
import { projectPath, type RuntimeSession } from '@src/research/runtime-client';
import { errorMessage, requestApi } from '@src/research/stage-client';
import { identifier } from '@src/workflow/contracts';
import { projectSummary, sessionResponse } from '@src/workflow/http-contracts';

/**
 * The one form that connects this tab to the workflow service, used by Settings
 * and by the documentation stages. The study ID is prefilled from the brief, so
 * a study is named once. The credential stays in memory for this tab only.
 */
export function StudioConnect({ onConnect, studyId, defaultCreate = false }: {
  onConnect: (session: RuntimeSession) => void; studyId?: string; defaultCreate?: boolean;
}) {
  const [create, setCreate] = useState(defaultCreate);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const errorId = useId();

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const projectId = String(values.get('project') ?? '').trim();
    const token = String(values.get('token') ?? '').trim();
    if (!identifier.safeParse(projectId).success) {
      setError('Use a study ID with up to 63 lowercase letters, digits, hyphens, or underscores.');
      return;
    }
    setPending(true);
    setError('');
    try {
      const [identity, summary] = await Promise.all([
        requestApi('/session', sessionResponse, { token }),
        create ? requestApi('/projects', projectSummary, {
          token, body: { id: projectId, name: String(values.get('name') ?? '').trim(), mode: 'fixture' },
        }) : requestApi(projectPath({ projectId }), projectSummary, { token }),
      ]);
      if (summary.project.id !== projectId) throw new Error('The workflow service returned a different project.');
      const role = summary.actorRole;
      if (role === 'operator') throw new Error('Service credentials cannot open a Studio session.');
      onConnect({
        token, projectId, userId: identity.id, mode: summary.project.mode, role,
        connectionId: crypto.randomUUID(),
      });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  const described = error ? errorId : undefined;
  return (
    <section className="work-card" aria-labelledby="studio-connect-heading">
      <div className="work-heading">
        <div>
          <h2 id="studio-connect-heading">Connect the workflow service</h2>
          <p>Authoritative records, review and history live in the workflow service. Your credential is held in memory for this tab and is never stored.</p>
        </div>
      </div>
      <form className="work-form" onSubmit={connect} aria-describedby={described}>
        <fieldset className="fields form-fields" disabled={pending}>
          <label>Study ID<input name="project" required maxLength={63} autoCapitalize="none" spellCheck={false}
            defaultValue={studyId} placeholder="e.g. checkout-research" aria-describedby={described} /></label>
          <label>Bearer credential<input type="password" name="token" required minLength={16} maxLength={512}
            autoComplete="off" aria-describedby={described} /></label>
          <label className="check wide"><input type="checkbox" checked={create}
            onChange={(event) => setCreate(event.target.checked)} />Create a synthetic fixture</label>
          {create && <label className="wide">Fixture name<input name="name" required maxLength={180} /></label>}
        </fieldset>
        <div className="work-actions">
          <button type="submit" className="work-primary" disabled={pending}>
            {pending ? 'Connecting…' : create ? 'Create & connect' : 'Connect'}
          </button>
        </div>
        {error && <p className="work-error" id={errorId} role="alert">{error}</p>}
      </form>
    </section>
  );
}
