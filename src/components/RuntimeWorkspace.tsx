import { useEffect, useState, type FormEvent } from 'react';
import type { z } from 'zod';
import { assistanceResponse, eventInput, gateResultSchema, identifier, workflow, type AssistanceResponse, type Command, type PhaseId } from '@src/workflow/contracts';
import {
  artifactPage, auditPage, commandResponse, journalPage, lineageResponse, phaseDetail, projectSummary, revisionTarget,
} from '@src/workflow/http-contracts';
import { projectPath, queryApi, type RuntimeSession } from '@src/research/runtime-client';
import { HelpTip, Icon } from './WorkspaceNavigation';

type Summary = z.output<typeof projectSummary>;
const views = [
  ['phases', 'Phases'], ['artifacts', 'Artifacts & lineage'], ['history', 'History'], ['commands', 'Fixture commands'],
] as const;

function humanize(value: string) {
  return value.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase());
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'The workflow request failed.';
}

type QueryResult<T> = { data?: T; error?: string; pending: boolean };

function useProjectQuery<T>(session: RuntimeSession, path: string, schema: z.ZodType<T>, refresh: number): QueryResult<T> {
  const url = projectPath(session) + path;
  const [result, setResult] = useState<{ url: string; data?: T; error?: string; pending: boolean }>();
  useEffect(() => {
    const request = new AbortController();
    setResult((previous) => ({ url, data: previous?.url === url ? previous.data : undefined, pending: true }));
    void queryApi(url, schema, { token: session.token, signal: request.signal }).then(
      (data) => { if (!request.signal.aborted) setResult({ url, data, pending: false }); },
      (error: unknown) => { if (!request.signal.aborted) setResult({ url, error: message(error), pending: false }); },
    );
    return () => request.abort();
  }, [url, schema, session.token, refresh]);
  return result?.url === url ? result : { pending: true };
}

function QueryState({ pending, error }: { pending: boolean; error?: string }) {
  if (error) return <p className="work-error" role="alert">{error}</p>;
  return pending ? <p className="work-note" role="status">Loading workflow records…</p> : null;
}

export function RuntimeWorkspace({ session, onSession, section, onNotice }: {
  session: RuntimeSession | null; onSession: (session: RuntimeSession | null) => void;
  section?: string; onNotice: (text: string) => void;
}) {
  return (
    <div className="project-page runtime-page">
      <header className="view-heading">
        <span className="view-icon"><Icon name="server" size={25} /></span>
        <div><h1>Workflow service</h1><p>Inspect authoritative phases, artifact lineage, and activity.</p></div>
      </header>
      {session
        ? <ConnectedWorkspace key={session.projectId} session={session} section={section} onNotice={onNotice} onDisconnect={() => onSession(null)} />
        : <ConnectWorkspace onConnect={onSession} />}
    </div>
  );
}

function ConnectWorkspace({ onConnect }: { onConnect: (session: RuntimeSession) => void }) {
  const [create, setCreate] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const projectId = String(values.get('project') ?? '').trim();
    const token = String(values.get('token') ?? '').trim();
    if (!identifier.safeParse(projectId).success) {
      setError('Use a project ID with up to 63 lowercase letters, digits, hyphens, or underscores.');
      return;
    }
    const session = { token, projectId };
    setPending(true);
    setError('');
    try {
      if (create) {
        await queryApi('/projects', projectSummary, {
          token, body: { id: projectId, name: String(values.get('name') ?? '').trim(), mode: 'fixture' },
        });
      } else {
        await queryApi(projectPath(session), projectSummary, { token });
      }
      onConnect(session);
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="work-card" aria-labelledby="connect-heading">
      <div className="work-heading">
        <div><h2 id="connect-heading">Connect a local project</h2><p>Your API credential is held in memory for this tab.</p></div>
        <HelpTip label="About workflow credentials">An author credential can create a synthetic fixture. Use an independently scoped reviewer credential for review.</HelpTip>
      </div>
      <form className="work-form" onSubmit={connect}>
        <fieldset className="fields form-fields" disabled={pending}>
          <label>Project ID<input name="project" required maxLength={63} autoCapitalize="none" spellCheck={false} placeholder="study-fixture" /></label>
          <label>Bearer credential<input type="password" name="token" required minLength={16} maxLength={512} autoComplete="off" /></label>
          <label className="check wide"><input type="checkbox" checked={create} onChange={(event) => setCreate(event.target.checked)} />Create a synthetic fixture</label>
          {create && <label className="wide">Fixture name<input name="name" required maxLength={180} /></label>}
        </fieldset>
        <div className="work-actions"><button type="submit" className="work-primary" disabled={pending}>
          {pending ? 'Connecting…' : create ? 'Create & connect' : 'Connect'}
        </button></div>
        {error && <p className="work-error" role="alert">{error}</p>}
      </form>
    </section>
  );
}

function ConnectedWorkspace({ session, section, onDisconnect, onNotice }: {
  session: RuntimeSession; section?: string; onDisconnect: () => void; onNotice: (text: string) => void;
}) {
  const [refresh, setRefresh] = useState(0);
  const summary = useProjectQuery(session, '', projectSummary, refresh);
  const active = views.find(([id]) => id === section)?.[0] ?? 'phases';

  return (
    <>
      <section className="work-card" aria-labelledby="connected-heading">
        <div className="work-heading">
          <div>
            <h2 id="connected-heading">{summary.data?.project.name ?? session.projectId}</h2>
            {summary.data && <p>{summary.data.project.mode === 'fixture' ? 'Synthetic fixture' : 'Research · Read only'} · {humanize(summary.data.actorRole)} · Revision {summary.data.project.revision}</p>}
          </div>
          <div className="work-actions runtime-utilities">
            <button type="button" disabled={summary.pending} onClick={() => setRefresh((value) => value + 1)}>Refresh</button>
            <button type="button" onClick={onDisconnect}>Disconnect</button>
          </div>
        </div>
        {summary.data && <dl className="runtime-metrics">
          <div><dt>Completed phases</dt><dd>{summary.data.counts.completePhases}</dd></div>
          <div><dt>Awaiting review</dt><dd>{summary.data.counts.awaitingReview}</dd></div>
          <div><dt>Active artifacts</dt><dd>{summary.data.counts.activeArtifacts}</dd></div>
          <div><dt>Stale phases</dt><dd>{summary.data.counts.stalePhases}</dd></div>
        </dl>}
        <QueryState {...summary} />
      </section>
      {summary.data && <>
        <nav className="runtime-nav work-nav" aria-label="Workflow service views">
          {views.filter(([id]) => id !== 'commands' || summary.data?.project.mode === 'fixture').map(([id, label]) =>
            <a key={id} href={'#settings/workflow/' + id} aria-current={id === active ? 'page' : undefined}>{label}</a>)}
        </nav>
        {active === 'phases' && <PhaseBoard session={session} summary={summary.data} refresh={refresh} />}
        {active === 'artifacts' && <ArtifactBrowser session={session} summary={summary.data} refresh={refresh} />}
        {active === 'history' && <History session={session} role={summary.data.actorRole} refresh={refresh} />}
        {active === 'commands' && (summary.data.project.mode === 'fixture'
          ? <FixtureCommand session={session} summary={summary.data} refresh={refresh} onSaved={(replayed) => {
            onNotice(replayed ? 'Original fixture command result restored.' : 'Fixture command saved.');
            setRefresh((value) => value + 1);
          }} />
          : <p className="work-note">Commands are available for synthetic fixture projects.</p>)}
      </>}
    </>
  );
}

function PhaseBoard({ session, summary, refresh }: { session: RuntimeSession; summary: Summary; refresh: number }) {
  const [phase, setPhase] = useState<PhaseId>('ideation');
  const detail = useProjectQuery(session, '/phases/' + phase, phaseDetail, refresh);
  return (
    <section className="work-card" aria-labelledby="runtime-phases">
      <div className="work-heading"><h2 id="runtime-phases">Phase explorer</h2></div>
      <div className="work-content runtime-phases">
        <ul className="runtime-phase-list" aria-label="Select a workflow phase">
          {summary.phases.map((item) => <li key={item.phase}>
            <button type="button" aria-pressed={phase === item.phase} onClick={() => setPhase(item.phase)}>
              <span>{item.label}</span><small>{humanize(item.status)}{item.stale ? ' · Stale' : ''}</small>
            </button>
          </li>)}
        </ul>
        <div className="runtime-detail">
          <QueryState {...detail} />
          {detail.data && <>
            <span className="work-badge">{detail.data.gate} · {detail.data.scope.toUpperCase()}</span>
            <h3>{detail.data.label}</h3>
            <p>{humanize(detail.data.state)} · {detail.data.artifactCount} active artifacts</p>
            {detail.data.dependencies.length > 0 && <p>Depends on {detail.data.dependencies.map((id) => workflow[id].label).join(', ')}.</p>}
            <h4>Actions from this state</h4>
            {detail.data.actions.length > 0 ? <ul className="data-list">{detail.data.actions.map((action) => (
              <li key={action.action}><strong>{humanize(action.action)}</strong>
                <span>{humanize(action.stage)} · {action.roles.map(humanize).join(' or ')}{action.external ? ' · External runtime required' : ''}</span>
                {action.needs.length > 0 && <span>Reviewed inputs required: {action.needs.map(humanize).join(', ')}</span>}
              </li>
            ))}</ul> : <p>No actions are defined from this state.</p>}
            {summary.project.mode === 'fixture' && <PhaseAssistance key={phase} session={session} phase={phase} revision={detail.data.revision} />}
          </>}
        </div>
      </div>
    </section>
  );
}

function PhaseAssistance({ session, phase, revision }: { session: RuntimeSession; phase: PhaseId; revision: number }) {
  const [result, setResult] = useState<AssistanceResponse>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function request() {
    setPending(true);
    setResult(undefined);
    setError('');
    try {
      setResult(await queryApi(projectPath(session) + '/assistance', assistanceResponse, {
        token: session.token, body: { phase, expectedRevision: revision },
      }));
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  return <section className="runtime-detail" aria-label="Phase assistance">
    <div className="work-actions"><button type="button" disabled={pending} onClick={() => void request()}>
      {pending ? 'Requesting guidance…' : 'Request guidance'}
    </button></div>
    {error && <p className="work-error" role="alert">{error}</p>}
    {result && <div aria-live="polite">
      <h4>Assistance trace</h4>
      <p>{result.trace.provider} · {humanize(result.trace.source)} · Revision {result.trace.revision}
        {result.trace.revision !== revision ? ' · Earlier project state' : ''}</p>
      <ol className="data-list">{result.trace.steps.map(({ step, outcome }) => (
        <li key={step}>{humanize(step)} · {humanize(outcome)}</li>
      ))}</ol>
      {result.status === 'failed' ? <p role="alert">{humanize(result.code)}</p> : <>
        <h4>Decision summary</h4><p>{result.output.decisionSummary}</p>
        <ul className="data-list">{result.output.considerations.map((item, index) => <li key={index}>{item}</li>)}</ul>
        <h4>Unverified suggestions</h4>
        <ul className="data-list">{[...result.output.suggestions, ...result.output.openQuestions].map((item, index) => <li key={index}>{item}</li>)}</ul>
      </>}
    </div>}
  </section>;
}

function ArtifactBrowser({ session, summary, refresh }: { session: RuntimeSession; summary: Summary; refresh: number }) {
  const [phase, setPhase] = useState('');
  const [status, setStatus] = useState('all');
  const [before, setBefore] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const params = new URLSearchParams({ status });
  if (phase) params.set('phase', phase);
  if (before !== null) params.set('beforeRevision', String(before));
  const page = useProjectQuery(session, '/artifacts?' + params, artifactPage, refresh);

  function reset() { setBefore(null); setSelected(null); }
  return (
    <section className="work-card" aria-labelledby="runtime-artifacts">
      <div className="work-heading"><div><h2 id="runtime-artifacts">Artifact lineage</h2><p>Inspect revision metadata and the records it depends on.</p></div></div>
      <div className="work-content">
        <div className="fields">
          <label>Filter by phase<select value={phase} onChange={(event) => { setPhase(event.target.value); reset(); }}>
            <option value="">All phases</option>
            {summary.phases.map((item) => <option key={item.phase} value={item.phase}>{item.label}</option>)}
          </select></label>
          <label>Artifact status<select value={status} onChange={(event) => { setStatus(event.target.value); reset(); }}>
            <option value="all">All statuses</option><option value="active">Active</option><option value="superseded">Superseded</option>
          </select></label>
        </div>
        <QueryState {...page} />
        {page.data && (page.data.items.length > 0
          ? <ul className="data-list runtime-records">{page.data.items.map((item) => <li key={item.id}>
            <button type="button" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
              {humanize(item.kind)} · {item.id}
            </button>
            <span>Revision {item.revision} · {item.supersededBy !== undefined ? 'Superseded' : item.review ? 'Reviewed' : 'Pending review'}</span>
          </li>)}</ul>
          : <p className="work-note">No artifacts match this selection.</p>)}
        <div className="work-actions">
          {before !== null && <button type="button" onClick={reset}>Newest artifacts</button>}
          {page.data?.nextBeforeRevision != null && <button type="button" onClick={() => {
            setBefore(page.data?.nextBeforeRevision ?? null); setSelected(null);
          }}>Older artifacts</button>}
        </div>
        {selected && <Lineage session={session} refresh={refresh} id={selected} onSelect={setSelected} />}
      </div>
    </section>
  );
}

function Lineage({ session, refresh, id, onSelect }: {
  session: RuntimeSession; refresh: number; id: string; onSelect: (id: string) => void;
}) {
  const result = useProjectQuery(session, '/artifacts/' + encodeURIComponent(id), lineageResponse, refresh);
  return (
    <section className="runtime-detail" aria-labelledby="runtime-lineage">
      <h3 id="runtime-lineage">Lineage for {id}</h3>
      <QueryState {...result} />
      {result.data && <>
        <p>{humanize(result.data.artifact.kind)} · {result.data.artifact.author} · {result.data.artifact.createdAt.slice(0, 10)}</p>
        <p>Digest <code>{result.data.artifact.digest}</code></p>
        {result.data.artifact.review && <p>Reviewed by {result.data.artifact.review.actor} at revision {result.data.artifact.review.revision}.</p>}
        {result.data.artifact.supersededBy !== undefined && <p>Superseded at revision {result.data.artifact.supersededBy}.</p>}
        <div className="runtime-lineage">
          {([['Inputs', result.data.inputs], ['Dependents', result.data.dependents]] as const).map(([label, items]) => (
            <div key={label}><h4>{label}</h4>
              {items.length ? <ul className="data-list">{items.map((item) => <li key={item.id}>
                <button type="button" onClick={() => onSelect(item.id)}>{humanize(item.kind)} · {item.id}</button>
              </li>)}</ul> : <p>None recorded.</p>}
            </div>
          ))}
        </div>
        {result.data.unresolvedInputs.length > 0 && <p className="work-note">Unresolved inputs: {result.data.unresolvedInputs.join(', ')}</p>}
      </>}
    </section>
  );
}

function History({ session, role, refresh }: { session: RuntimeSession; role: Summary['actorRole']; refresh: number }) {
  const [audit, setAudit] = useState(false);
  const [after, setAfter] = useState(0);
  const journal = useProjectQuery(session, '/journal?after=' + after, journalPage, refresh);
  return (
    <section className="work-card" aria-labelledby="runtime-history">
      <div className="work-heading"><h2 id="runtime-history">Workflow history</h2></div>
      <div className="work-content">
        {role === 'reviewer' && <label className="check"><input type="checkbox" checked={audit} onChange={(event) => setAudit(event.target.checked)} />Show denied attempts</label>}
        {audit ? <AuditHistory session={session} refresh={refresh} /> : <>
          <QueryState {...journal} />
          {journal.data && (journal.data.items.length ? <ol className="data-list">
            {journal.data.items.map((entry) => <li key={entry.revision}>
              <strong>Revision {entry.revision} · {humanize(entry.action)}</strong>
              <span>{workflow[entry.phase].label} · {entry.actor} · {humanize(entry.outcome.state)}</span>
              {entry.outcome.stale.length > 0 && <span>Reassessment needed: {entry.outcome.stale.map((phase) => workflow[phase].label).join(', ')}</span>}
            </li>)}
          </ol> : <p className="work-note">No commands have been recorded.</p>)}
          <HistoryControls after={after} next={journal.data?.nextAfter} onPage={setAfter} />
        </>}
      </div>
    </section>
  );
}

function AuditHistory({ session, refresh }: { session: RuntimeSession; refresh: number }) {
  const [after, setAfter] = useState(0);
  const records = useProjectQuery(session, '/audit?after=' + after, auditPage, refresh);
  return <>
    <QueryState {...records} />
    {records.data && (records.data.items.length ? <ol className="data-list">
      {records.data.items.map((entry, index) => <li key={after + index}>
        <strong>{entry.status} · {humanize(entry.action)}</strong><span>{entry.code} · {entry.actor} · {entry.at}</span>
      </li>)}
    </ol> : <p className="work-note">No denied attempts have been recorded.</p>)}
    <HistoryControls after={after} next={records.data?.nextAfter} onPage={setAfter} />
  </>;
}

function HistoryControls({ after, next, onPage }: { after: number; next?: number | null; onPage: (page: number) => void }) {
  if (after === 0 && next == null) return null;
  return <div className="work-actions">
    {after !== 0 && <button type="button" onClick={() => onPage(0)}>First page</button>}
    {next != null && <button type="button" onClick={() => onPage(next)}>Next page</button>}
  </div>;
}

const exampleSnapshot = JSON.stringify({
  repository: 'example/storefront', commit: 'a'.repeat(40), journey: 'Synthetic checkout', objective: null,
  scopeRef: 'fixture-scope', coverage: 'partial', gaps: ['Synthetic fixture metadata'],
}, null, 2);

function FixtureCommand({ session, summary, refresh, onSaved }: {
  session: RuntimeSession; summary: Summary; refresh: number; onSaved: (replayed: boolean) => void;
}) {
  const [phase, setPhase] = useState<PhaseId>('context');
  const [action, setAction] = useState('');
  const [data, setData] = useState('{}');
  const [inputs, setInputs] = useState('');
  const [assessed, setAssessed] = useState<{ command: Command; result: z.output<typeof gateResultSchema> } | null>(null);
  const [committed, setCommitted] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const detail = useProjectQuery(session, '/phases/' + phase, phaseDetail, refresh);
  const actions = detail.data?.actions ?? [];
  const current = actions.find((item) => item.action === action);
  const fieldsCurrent = detail.data?.revision === summary.project.revision;

  function resetOutcome() { setAssessed(null); setCommitted(null); setError(''); }

  async function loadRevisionTarget(id: string) {
    if (!id || pending) return;
    resetOutcome();
    setPending(true);
    try {
      const record = await queryApi(projectPath(session) + '/revision-targets/' + encodeURIComponent(id), revisionTarget, { token: session.token });
      if (record.revision !== summary.project.revision) throw new Error('Refresh the project before editing this artifact.');
      setData(JSON.stringify({ artifactId: record.artifact.id, digest: record.artifact.digest, rationale: '', replacement: record.replacement }, null, 2));
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  async function assess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetOutcome();
    if (!current?.allowedForRole || current.external || !fieldsCurrent || pending) return;
    setPending(true);
    try {
      let payload: unknown;
      try { payload = JSON.parse(data); } catch { throw new Error('Enter valid JSON in the command data field.'); }
      const parsed = eventInput.safeParse({
        key: crypto.randomUUID(), expectedRevision: summary.project.revision, phase, action, data: payload,
        inputs: inputs.split(/[\s,]+/).filter(Boolean),
      });
      if (!parsed.success) throw new Error('Enter valid artifact IDs and command data.');
      const result = await queryApi(projectPath(session) + '/assess', gateResultSchema, { token: session.token, body: parsed.data });
      setAssessed({ command: parsed.data, result });
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  async function commit() {
    if (!assessed || assessed.result.status !== 'PASS' || pending || committed !== null ||
        assessed.command.expectedRevision !== summary.project.revision) return;
    setPending(true);
    setError('');
    try {
      const result = await queryApi(projectPath(session) + '/commands', commandResponse, { token: session.token, body: assessed.command });
      setCommitted(result.entry.revision);
      onSaved(result.replayed);
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="work-card" aria-labelledby="runtime-commands">
      <div className="work-heading"><div><h2 id="runtime-commands">Assess a fixture command</h2><p>Test the gate on synthetic data. Assessment leaves the project revision unchanged.</p></div></div>
      <form className="work-form" onSubmit={assess}>
        <fieldset disabled={pending} className="fields form-fields">
          <label>Phase<select value={phase} onChange={(event) => {
            const chosen = summary.phases.find((item) => item.phase === event.target.value);
            if (chosen) { setPhase(chosen.phase); setAction(''); setData('{}'); setInputs(''); resetOutcome(); }
          }}>{summary.phases.map((item) => <option key={item.phase} value={item.phase}>{item.label}</option>)}</select></label>
          <label>Action<select value={current ? action : ''} disabled={!fieldsCurrent} onChange={(event) => {
            setAction(event.target.value); setData('{}'); setInputs(''); resetOutcome();
          }}>
            <option value="">Choose action</option>
            {actions.map((item) => <option key={item.action} value={item.action} disabled={!item.allowedForRole || item.external}>
              {humanize(item.action)}{item.allowedForRole ? '' : ' · ' + item.roles.join(' or ')}
            </option>)}
          </select></label>
          {action === 'revise_artifact' && <RevisionTargets session={session} phase={phase} refresh={refresh} onLoad={loadRevisionTarget} />}
          <label className="wide">Command data (JSON)<textarea className="command-data" required value={data}
            onChange={(event) => { setData(event.target.value); resetOutcome(); }} rows={8} /></label>
          <label className="wide">Input artifact IDs (optional)<input value={inputs}
            onChange={(event) => { setInputs(event.target.value); resetOutcome(); }} placeholder="artifact-1, artifact-2" /></label>
        </fieldset>
        <QueryState {...detail} />
        <div className="work-actions">
          <button type="submit" className="work-primary" disabled={!current || pending || !fieldsCurrent}>Assess command</button>
          {action === 'record_snapshot' && <button type="button" disabled={pending} onClick={() => { setData(exampleSnapshot); resetOutcome(); }}>Load example snapshot</button>}
        </div>
        {error && <p className="work-error" role="alert">{error}</p>}
        {assessed && <div className="work-note" role="status">
          <strong>{assessed.result.status} · {assessed.result.gateId}</strong>
          {assessed.result.reasons.map((reason) => <p key={reason}>{humanize(reason)}</p>)}
          {assessed.result.missing.length > 0 && <p>Needed: {assessed.result.missing.join(', ')}</p>}
          {assessed.result.impact.stalePhases.length > 0 && <p>Phases to reassess: {assessed.result.impact.stalePhases.map((id) => workflow[id].label).join(', ')}.</p>}
          {assessed.result.impact.supersededArtifactIds.length > 0 && <p>Artifact revisions affected: {assessed.result.impact.supersededArtifactIds.join(', ')}.</p>}
          {committed !== null && <p>Recorded at revision {committed}.</p>}
        </div>}
        {assessed?.result.status === 'PASS' && committed === null && <div className="work-actions">
          <button type="button" disabled={pending || assessed.command.expectedRevision !== summary.project.revision} onClick={() => void commit()}>Apply fixture command</button>
        </div>}
      </form>
    </section>
  );
}

function RevisionTargets({ session, phase, refresh, onLoad }: {
  session: RuntimeSession; phase: PhaseId; refresh: number; onLoad: (id: string) => Promise<void>;
}) {
  const records = useProjectQuery(session, '/artifacts?status=active&phase=' + phase, artifactPage, refresh);
  return <div className="wide">
    <QueryState {...records} />
    <label>Artifact to revise<select defaultValue="" onChange={(event) => void onLoad(event.target.value)}>
      <option value="">Choose an active artifact</option>
      {records.data?.items.map((item) => <option value={item.id} key={item.id}>{humanize(item.kind)} · {item.id}</option>)}
    </select></label>
    <p>Describe the reason for the change and edit the replacement values before assessing.</p>
  </div>;
}
