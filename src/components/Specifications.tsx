import { useState } from 'react';
import { manifest } from 'virtual:research-plan';
import { getSpecifications, planFileLink, type Phase } from '@src/planning';

interface SpecificationsProps {
  phase: Phase;
}

export function Specifications({ phase }: SpecificationsProps) {
  const [query, setQuery] = useState('');
  const specifications = getSpecifications(manifest.entries, phase, query);

  return (
    <section className="specifications" aria-labelledby="specs-heading">
      <div className="section-heading">
        <div>
          <h2 id="specs-heading">Implementation specifications</h2>
          <p role="status">{specifications.length} {specifications.length === 1 ? 'contract' : 'contracts'}</p>
        </div>
        <label className="search">
          <span className="sr-only">Filter specifications</span>
          <input
            type="search"
            placeholder="Filter specs"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      {specifications.length === 0 ? (
        <p className="empty-state">No contracts match your filter.</p>
      ) : (
        <div className="spec-list">
          {specifications.map((specification) => (
            <details key={specification.id} className="spec">
              <summary>
                <code>{specification.id}</code>
                <span>{specification.description}</span>
              </summary>
              <dl>
                <dt>Acceptance</dt>
                <dd>{specification.acceptance}</dd>
                <dt>Scope</dt>
                <dd>{specification.delivery_scope}</dd>
                <dt>Spec file</dt>
                <dd><a href={planFileLink(specification.path)}><code>.archive/active-plan/{specification.path}</code></a></dd>
                <dt>Target path</dt>
                <dd><code>{specification.target_path}</code></dd>
                <dt>Prerequisites</dt>
                <dd>{specification.depends_on.join(', ') || 'None listed'}</dd>
              </dl>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
