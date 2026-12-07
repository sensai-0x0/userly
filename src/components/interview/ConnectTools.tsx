import { integrationPlans, type IntegrationPlan } from '@src/research/integrations';
import { keyOwner, type InterviewView } from '@src/workflow/interview';
import { contextKeys, type ContextKeyName } from '@src/workflow/context-keys';
import { stageDefinitions } from '@src/workflow/lifecycle';

const keyByLabel = new Map<string, ContextKeyName>(Object.entries(contextKeys).map(([key, { label }]) => [label, key as ContextKeyName]));

function MissingAnswer({ label }: { label: string }) {
  const key = keyByLabel.get(label);
  const owner = key ? keyOwner(key) : null;
  return owner
    ? <a href={'#studio/interview/' + owner}>{label}<span className="sr-only"> (answer it in {stageDefinitions[owner].label})</span></a>
    : <span>{label}</span>;
}

function ToolCard({ plan }: { plan: IntegrationPlan }) {
  const { tool } = plan;
  const headingId = 'tool-' + tool.id;
  return (
    <li className="tool-card" aria-labelledby={headingId} data-ready={plan.ready || undefined}>
      <header>
        <h3 id={headingId}>{tool.name}</h3>
        <span className="tool-category">{tool.category}</span>
        <span className="tool-status">Not connected</span>
      </header>
      <p className="tool-summary">{tool.summary}</p>
      <div className="tool-columns">
        <div><h4>Would bring in</h4><ul>{tool.reads.map((item) => <li key={item}>{item}</li>)}</ul></div>
        <div><h4>Could write, with your approval</h4><ul>{tool.writes.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </div>
      {tool.participantData && (
        <p className="tool-consent">Touches participant data: consent, pseudonymous IDs, retention and withdrawal apply before anything is collected.</p>
      )}
      {plan.missing.length > 0 && (
        <p className="tool-missing">Needs {plan.missing.map((label, index) => (
          <span key={label}>{index > 0 && ', '}<MissingAnswer label={label} /></span>
        ))} from the interview.</p>
      )}
      {plan.drafts.map((item) => (
        <details key={item.title} className="tool-draft">
          <summary>Preview draft: {item.title}</summary>
          <pre>{item.preview}</pre>
          <p>Draft only. Nothing is sent from this build.</p>
        </details>
      ))}
    </li>
  );
}

/** The last step of the interview: which tools would capture what, built from what was settled. */
export function ConnectTools({ view }: { view: InterviewView }) {
  const plans = integrationPlans(view);
  const ready = plans.filter((plan) => plan.ready);
  const later = plans.filter((plan) => !plan.ready);
  return (
    <section className="connect-tools" aria-labelledby="connect-tools-heading">
      <header className="connect-heading">
        <h2 id="connect-tools-heading">Connect your tools</h2>
        <p>Here is what each tool would bring into this project and what it could draft from your answers.
          Every write is a draft you approve first, and tools that touch participant data need consent before collecting anything.</p>
      </header>
      {ready.length > 0 && (
        <>
          <h3 className="connect-group">Ready to draft from your interview</h3>
          <ul className="tool-grid">{ready.map((plan) => <ToolCard key={plan.tool.id} plan={plan} />)}</ul>
        </>
      )}
      {later.length > 0 && (
        <>
          <h3 className="connect-group">Needs a few more answers</h3>
          <ul className="tool-grid">{later.map((plan) => <ToolCard key={plan.tool.id} plan={plan} />)}</ul>
        </>
      )}
      <p className="connect-foot">
        No tool is connected from this build. Connections will be set up with the research service; see <a href="#settings/integrations">Research integrations</a> for what it supports today.
      </p>
    </section>
  );
}
