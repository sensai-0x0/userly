import type { z } from 'zod';
import type { contextResponse, DocumentResponse, StageView } from '@src/workflow/stage-http-contracts';
import { readinessNotes } from './view-model';

type Context = z.output<typeof contextResponse>;

const classificationLabel = {
  user_fact: 'Your fact', observed_evidence: 'Observed evidence', generated_assumption: 'Generated assumption',
  approved_knowledge: 'Approved knowledge',
} as const;

/** Context, assumptions, evidence and history, available on demand without crowding the document. */
export function Inspector({ view, document, context }: {
  view: StageView; document: DocumentResponse | null; context: Context | null;
}) {
  const current = document?.document;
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
          ) : <p className="studio-muted">No context recorded yet.</p>}
        </details>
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
          {current?.evidenceRefs.length
            ? <ul className="studio-list">{current.evidenceRefs.map((ref) => <li key={ref}><code>{ref}</code></li>)}</ul>
            : <p className="studio-muted">No observed evidence is linked. Generated content is not evidence.</p>}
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
