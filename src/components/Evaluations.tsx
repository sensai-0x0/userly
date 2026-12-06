import { useState } from 'react';
import { evaluationSuites, getEvaluations, graderLabels } from '@src/evaluations';

export function Evaluations({ suiteId }: { suiteId: string }) {
  const [query, setQuery] = useState('');
  const suite = evaluationSuites.find((item) => item.id === suiteId) ?? evaluationSuites[0];
  const cases = getEvaluations(suite.id, query);

  return (
    <div className="evaluation-page">
      <div className="page-heading">
        <div><h1>Evaluations</h1><p className="page-lede">Automated checks that the workspace and research workflows behave as specified.</p></div>
      </div>

      <div className="evaluation-intro">
        <h2>Verify the workspace and research workflows</h2>
        <p>Browse pass criteria, linked contracts, and what each case needs to run. Workspace browser checks cover the local app. Research execution and approval have separate gates.</p>
        <p><a href="#settings/plan/evals">Read the evaluation loop</a> · <a href="#settings/plan/tooling">View evaluation tooling</a></p>
        {suite.id === 'ADDON' && <p>These cases come from the v0.4 Eval add-on. Use the selected case or phase with the active runner.</p>}
        <p className="evaluation-command">
          Run the workspace suite from the terminal
          <code>python3 .archive/active-plan/scripts/run_evals.py --run --phase WORKSPACE</code>
        </p>
      </div>

      <section aria-labelledby="cases-heading">
        <div className="section-heading evaluation-heading">
          <div>
            <h2 id="cases-heading">Evaluation cases</h2>
            <p role="status">{cases.length} {cases.length === 1 ? 'case' : 'cases'}</p>
          </div>
          <div className="evaluation-filters">
            <label>
              <span className="sr-only">Evaluation suite</span>
              <select
                value={suite.id}
                onChange={(event) => { window.location.hash = `evaluations/${event.target.value}`; }}
              >
                {evaluationSuites.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="search">
              <span className="sr-only">Filter evaluations</span>
              <input type="search" placeholder="Filter cases" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          </div>
        </div>

        {cases.length === 0 ? (
          <p className="empty-state">No evaluation cases match your filter.</p>
        ) : (
          <div className="spec-list">
            {cases.map((evaluation) => (
              <details key={evaluation.id} className="spec evaluation-case">
                <summary>
                  <code>{evaluation.id}</code>
                  <span>{evaluation.title}</span>
                  <small>{graderLabels[evaluation.grader]}</small>
                </summary>
                <dl>
                  <dt>Pass criterion</dt>
                  <dd>{evaluation.expected}</dd>
                  <dt>Contracts</dt>
                  <dd>{evaluation.spec_ids.join(', ')}</dd>
                  <dt>Case file</dt>
                  <dd><code>.archive/active-plan/{evaluation.path}</code></dd>
                  {evaluation.test_nodeid && (
                    <>
                      <dt>Test</dt>
                      <dd><code>{evaluation.test_nodeid}</code></dd>
                    </>
                  )}
                </dl>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
