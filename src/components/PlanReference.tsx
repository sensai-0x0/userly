import { lazy, Suspense, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { documents as sources, manifest } from 'virtual:research-plan';
import { planFileLink, planVersion } from '@src/planning';
import { downloadText } from '@src/research/drafts';

const PlanFiles = lazy(() => import('./PlanFiles').then(({ PlanFiles }) => ({ default: PlanFiles })));

const documents = {
  phases: { title: 'Phase map', filename: 'phase-map.md', content: sources.phaseMap },
  build: { title: 'Build order', filename: 'build-order.md', content: sources.buildOrder },
  gates: { title: 'Gate policy', filename: 'hook-gates.md', content: sources.gatePolicy },
  decisions: { title: 'Open decisions', filename: 'open-decisions.md', content: sources.openDecisions },
  codex: { title: 'Dual-harness workflow', filename: 'codex-integration.md', content: sources.dualHarness },
  evals: { title: 'Evaluation loop', filename: 'loop.md', content: sources.evalLoop },
  tooling: { title: 'Evaluation tooling', filename: 'tooling.md', content: sources.evalTooling },
};

const documentLinks = new Map(
  Object.entries(documents).map(([id, document]) => [document.filename, `#settings/plan/${id}`]),
);

function contractLink(id: string) {
  return `#settings/plan/contracts/${id}`;
}

export function PlanReference({ section, contractId }: { section: string; contractId?: string }) {
  const page = section === 'contracts' || section === 'files' || Object.hasOwn(documents, section)
    ? section as keyof typeof documents | 'contracts' | 'files'
    : 'phases';
  const document = page === 'contracts' || page === 'files' ? null : documents[page];

  return (
    <div className="project-page">
      <div className="page-heading">
        <div><h1>Engineering plan</h1><p className="page-lede">How Userly is being built: order, gates, decisions and source files.</p></div>
        <span className="plan-version">Plan v{planVersion(manifest.version)}</span>
      </div>
      <nav className="work-nav" aria-label="Plan reference">
        {Object.entries(documents).map(([id, item]) => (
          <a key={id} href={`#settings/plan/${id}`} aria-current={page === id ? 'page' : undefined}>{item.title}</a>
        ))}
        <a href="#settings/plan/contracts" aria-current={page === 'contracts' ? 'page' : undefined}>Dependencies</a>
        <a href="#settings/plan/files" aria-current={page === 'files' ? 'page' : undefined}>Project files</a>
      </nav>
      {document ? (
        <article className="work-card">
          <div className="work-heading">
            <h2>{document.title}</h2>
            <button onClick={() => downloadText(document.filename, document.content, 'text/markdown')}>Download source</button>
          </div>
          <div className="work-content reference-markdown" tabIndex={0} role="region" aria-label="Document text">
            <Markdown remarkPlugins={[remarkGfm]} components={{
              a: ({ href, children }) => {
                const route = href && documentLinks.get(href.split('#')[0].split('/').at(-1) || '');
                if (route) return <a href={route}>{children}</a>;
                return href?.startsWith('https://') ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>;
              },
            }}>{document.content.replace(/^# .+\r?\n(?:\r?\n)?/, '')}</Markdown>
          </div>
        </article>
      ) : page === 'files' ? (
        <Suspense fallback={<p role="status">Loading project files…</p>}>
          <PlanFiles route={contractId} />
        </Suspense>
      ) : <ContractExplorer contractId={contractId} />}
    </div>
  );
}

function ContractExplorer({ contractId }: { contractId?: string }) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const selected = manifest.entries.find((entry) => entry.id === contractId);
  const matches = manifest.entries.filter((entry) => `${entry.id} ${entry.description}`.toLowerCase().includes(term));

  return (
    <section className="work-card" aria-labelledby="dependency-title">
      <div className="work-heading"><div>
        <h2 id="dependency-title">Contract dependencies</h2>
        <p>Browse prerequisites and dependent work in the active manifest.</p>
      </div></div>
      <div className="work-content contract-layout">
        <div>
          <label className="search contract-search">
            <span>Filter contracts</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <p role="status">{matches.length} {matches.length === 1 ? 'contract' : 'contracts'}</p>
          <ul className="contract-results">
            {matches.map((match) => <li key={match.id}>
              <a href={contractLink(match.id)} aria-current={match.id === selected?.id ? 'location' : undefined}>
                <code>{match.id}</code><small>{match.description}</small>
              </a>
            </li>)}
          </ul>
        </div>

        {selected ? <article className="work-note contract-details" aria-labelledby="selected-contract">
          <h3 id="selected-contract">{selected.id}</h3>
          <p>{selected.description}</p>
          <dl>
            <dt>Specification</dt><dd><a href={planFileLink(selected.path)}><code>.archive/active-plan/{selected.path}</code></a></dd>
            <dt>Scope</dt><dd>{selected.delivery_scope}</dd>
            <dt>Acceptance</dt><dd>{selected.acceptance}</dd>
          </dl>
          <ContractLinks heading="Prerequisites" ids={selected.depends_on} />
          <ContractLinks heading="Required by" ids={manifest.entries.filter((entry) => entry.depends_on.includes(selected.id)).map((entry) => entry.id)} />
        </article> : <p className="work-note">{contractId ? 'Contract not found.' : 'Select a contract to inspect its dependencies.'}</p>}
      </div>
    </section>
  );
}

function ContractLinks({ heading, ids }: { heading: string; ids: string[] }) {
  return (
    <section aria-label={heading} className="contract-links">
      <h4>{heading}</h4>
      {ids.length === 0 ? <p>None listed</p> : <ul>{ids.map((id) => <li key={id}><a href={contractLink(id)}><code>{id}</code></a></li>)}</ul>}
    </section>
  );
}
