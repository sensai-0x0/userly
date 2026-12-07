import { useState } from 'react';
import type { z } from 'zod';
import type { contextResponse, DocumentResponse, StageView } from '@src/workflow/stage-http-contracts';
import { documentFor } from '@src/workflow/behaviour-registry';
import { labelOf } from '@src/workflow/context-keys';
import { lifecycleStages, stageDefinitions, type LifecycleStage } from '@src/workflow/lifecycle';
import { readinessNotes } from './view-model';

type Context = z.output<typeof contextResponse>;
type Revision = DocumentResponse['document'];
type LoadSource = (stage: LifecycleStage, revision: number) => Promise<DocumentResponse>;
const documentsByKind = new Map(lifecycleStages.map((stage) => [documentFor(stage).kind, { stage, title: documentFor(stage).title }]));

function ReferencedDocument({ kind, revision, projectId, loadSource }: {
  kind: string; revision: number; projectId: string; loadSource?: LoadSource;
}) {
  const reference = documentsByKind.get(kind);
  const [result, setResult] = useState<Revision | 'loading' | 'unavailable' | null>(null);

  async function inspect() {
    if (!reference || !loadSource) return;
    setResult('loading');
    try {
      const { document } = await loadSource(reference.stage, revision);
      setResult(document.projectId === projectId && document.stage === reference.stage &&
        document.kind === kind && document.revision === revision ? document : 'unavailable');
    } catch {
      setResult('unavailable');
    }
  }

  return (
    <li>
      {reference?.title ?? labelOf(kind)} · revision {revision}
      {reference && loadSource ? (
        <details className="work-details" onToggle={(event) => {
          if (event.currentTarget.open && result === null) void inspect();
        }}>
          <summary>Inspect source</summary>
          {result === 'loading' && <p role="status">Loading source revision…</p>}
          {result === 'unavailable' && <>
            <p className="studio-muted" role="status">Source revision unavailable.</p>
            <button type="button" className="studio-link" onClick={() => void inspect()}>Retry source</button>
          </>}
          {result && result !== 'loading' && result !== 'unavailable' && (
            <>
              <p className="studio-muted" role="status">
                Saved by {result.author} on <time dateTime={result.createdAt}>{new Date(result.createdAt).toLocaleDateString()}</time>.
              </p>
              <a href={'#studio/' + reference.stage}>Open {stageDefinitions[reference.stage].label} stage</a>
            </>
          )}
        </details>
      ) : <p className="studio-muted">Source revision unavailable.</p>}
    </li>
  );
}

function SectionInputs({ document, context, loadSource }: {
  document: Revision | undefined; context: Context | null; loadSource?: LoadSource;
}) {
  const inputs = new Map(context?.items.map((item) => [item.key, item]));
  const sections = document?.sections.filter((section) => Object.keys(section.inputRevisions).length > 0) ?? [];
  return (
    <details className="work-details">
      <summary>Section sources ({sections.length})</summary>
      {document && sections.length ? sections.map((section) => (
        <div key={section.id}>
          <h3 className="studio-subhead">{section.title}</h3>
          <ul className="studio-list">
            {Object.entries(section.inputRevisions).map(([reference, revision]) => {
              const key = reference.slice(4);
              if (reference.startsWith('doc:')) {
                return <ReferencedDocument key={reference + '/' + revision} kind={key} revision={revision}
                  projectId={document.projectId} loadSource={loadSource} />;
              }
              const current = inputs.get(key);
              return <li key={reference}>
                {labelOf(key)}{' · '}
                {revision === 0 ? (current ? 'Unknown when drafted; now supplied' : 'Unknown when drafted')
                  : <>version {revision} · {current?.version === revision ? current.source
                    : current ? 'Historical value unavailable; current version ' + current.version : 'Source unavailable'}</>}
              </li>;
            })}
          </ul>
        </div>
      )) : <p className="studio-muted">No section inputs recorded.</p>}
    </details>
  );
}

const classificationLabel = {
  user_fact: 'Your fact', observed_evidence: 'Observed evidence', generated_assumption: 'Generated assumption',
  approved_knowledge: 'Approved knowledge',
} as const;

/** Context, assumptions, evidence and history, available on demand without crowding the document. */
export function Inspector({ view, document, context, loadSourceRevision }: {
  view: StageView; document: DocumentResponse | null; context: Context | null; loadSourceRevision?: LoadSource;
}) {
  const current = document?.document.stage === view.stage ? document.document : undefined;
  const findings = current?.validation.findings ?? [];
  return (
    <section className="work-card studio-inspector" aria-labelledby="studio-inspector-heading">
      <div className="work-heading"><div><h2 id="studio-inspector-heading">Inspector</h2>
        <p>What this stage used, assumed and checked.</p></div></div>
      <div className="work-content">
        <details className="work-details">
          <summary>Readiness</summary>
          <ul className="studio-list">{readinessNotes(view).map((note) => <li key={note}>{note}</li>)}</ul>
        </details>
        <details className="work-details">
          <summary>Project context ({context?.items.length ?? 0})</summary>
          {context?.items.length ? (
            <dl className="studio-facts">
              {context.items.map((item) => (
                <div key={item.key}>
                  <dt>{item.key.replaceAll('_', ' ')} <span className="studio-origin" data-origin={item.classification}>
                    {classificationLabel[item.classification]}</span></dt>
                  <dd>{item.value}<br /><span className="studio-muted">v{item.version} · {item.source}</span></dd>
                </div>
              ))}
            </dl>
          ) : <p className="studio-muted">{context ? 'No context recorded yet.' : 'Project context unavailable.'}</p>}
        </details>
        <SectionInputs key={current ? current.projectId + '/' + current.stage : view.stage}
          document={current} context={context} loadSource={loadSourceRevision} />
        <details className="work-details">
          <summary>Assumptions and unknowns ({(current?.assumptions.length ?? 0) + (current?.unknowns.length ?? 0)})</summary>
          {current?.assumptions.length ? <><h3 className="studio-subhead">Assumptions</h3>
            <ul className="studio-list">{current.assumptions.map((item) => <li key={item}>{item}</li>)}</ul></> : null}
          {current?.unknowns.length ? <><h3 className="studio-subhead">Unknowns</h3>
            <ul className="studio-list">{current.unknowns.map((item) => <li key={item}>{item}</li>)}</ul></> : null}
          {!current?.assumptions.length && !current?.unknowns.length && <p className="studio-muted">None recorded.</p>}
        </details>
        <details className="work-details">
          <summary>Validation findings ({findings.length})</summary>
          {findings.length ? (
            <ul className="studio-list">{findings.map((finding, index) => (
              <li key={index}>{finding.sectionId ? finding.sectionId.replaceAll('_', ' ') + ': ' : ''}{finding.message}</li>
            ))}</ul>
          ) : <p className="studio-muted">{current ? 'No findings.' : 'No document yet.'}</p>}
        </details>
        <details className="work-details">
          <summary>Evidence references ({current?.evidenceRefs.length ?? 0})</summary>
          {view.readiness.evidenceValidity === 'invalidated' && (
            <p className="work-note">Linked research evidence needs revalidation.</p>
          )}
          {current?.evidenceRefs.length
            ? <ul className="studio-list">{[...new Set(current.evidenceRefs)].map((ref) => (
              <li key={ref}><code>{ref}</code> · Evidence source unavailable in this workspace</li>
            ))}</ul>
            : <p className="studio-muted">No observed evidence is linked to this document.</p>}
        </details>
        <details className="work-details">
          <summary>Revision history ({document?.history.length ?? 0})</summary>
          {document?.history.length ? (
            <ol className="studio-list">{document.history.map((entry) => (
              <li key={entry.revision}>Revision {entry.revision}: {entry.reason.replaceAll('_', ' ')} by {entry.author},{' '}
                <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time> ({entry.validation})</li>
            ))}</ol>
          ) : <p className="studio-muted">No revisions yet.</p>}
        </details>
      </div>
    </section>
  );
}
