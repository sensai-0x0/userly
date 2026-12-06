import { currentSnapshot, type Workspace } from '@src/research/workspace';
import { HelpTip, Icon, PhaseLinks, projectViews } from './WorkspaceNavigation';

export function WorkspaceOverview({ state }: { state: Workspace }) {
  const snapshot = currentSnapshot(state);
  const hasIntake = Boolean(state.brief.decision && state.journey);
  const next = !hasIntake ? projectViews[0] : (!snapshot || !state.linkedPath) ? projectViews[1] : projectViews[3];
  const status = [
    { label: 'Research intake', value: hasIntake ? 'Decision & journey saved' : 'Decision & journey needed', done: hasIntake },
    { label: 'Repository', value: snapshot ? snapshot.source === 'fixture' ? 'Synthetic fixture' : snapshot.repository : 'Snapshot needed', done: Boolean(snapshot) },
    { label: 'Saved drafts', value: state.drafts.length ? String(state.drafts.length) : 'No drafts yet', done: state.drafts.length > 0 },
  ];
  return (
    <div className="overview">
      <section className="overview-hero" aria-labelledby="overview-title">
        <div className="hero-copy">
          <span className="hero-kicker"><Icon name="spark" size={15} /> Product research workspace</span>
          <h1 id="overview-title">Make better<br />product decisions.</h1>
          <p>Connect research questions, pinned code, and evidence in one workspace.</p>
          <div className="hero-actions">
            <a className="hero-primary" href={'#project/' + next.id}>{hasIntake ? 'Continue research' : 'Start research'}<Icon name="arrow" size={18} /></a>
            <a href="#G01">Explore the workflow</a>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit orbit-outer" /><div className="hero-orbit orbit-middle" /><div className="hero-orbit orbit-inner" />
          <div className="hero-core"><Icon name="brand" size={52} /></div>
          <div className="hero-node node-intake"><Icon name="intake" size={22} /></div>
          <div className="hero-node node-graph"><Icon name="graph" size={25} /></div>
          <div className="hero-node node-check"><Icon name="check" size={22} /></div>
          <div className="hero-node node-spark"><Icon name="spark" size={22} /></div>
        </div>
      </section>
      <div className="overview-grid">
        <section aria-labelledby="workflow-heading">
          <div className="overview-heading"><div><h2 id="workflow-heading">Research tools</h2><p>Work on one part of your study at a time.</p></div></div>
          <ul className="tool-grid">
            {projectViews.map(({ id, label, icon, detail }, index) => (
              <li key={id}><a href={'#project/' + id} className={id === next.id ? 'tool-recommended' : undefined}>
                <span className={'tool-icon tool-icon-' + index}><Icon name={icon} /></span>
                <span><strong>{label}</strong><small>{detail}</small></span>
                <Icon name="chevron" size={17} />
              </a></li>
            ))}
          </ul>
        </section>
        <section className="overview-project" aria-labelledby="overview-project-heading">
          <div className="overview-heading">
            <div><h2 id="overview-project-heading">Your project</h2><p>{state.brief.product || 'Untitled study'}</p></div>
            <HelpTip label="About browser drafts">Local drafts stay in this browser and are separate from authoritative workflow records.</HelpTip>
          </div>
          <dl>{status.map(({ label, value, done }) => (
            <div key={label}><span className={done ? 'status-done' : 'status-pending'} aria-hidden="true">
              {done && <Icon name="done" size={13} />}
            </span><div><dt>{label}</dt><dd>{value}</dd></div></div>
          ))}</dl>
          <a className="overview-api-link" href="#runtime"><Icon name="server" size={17} /> Open workflow API <Icon name="arrow" size={17} /></a>
        </section>
      </div>
      <section className="overview-phases" aria-labelledby="overview-phases-heading">
        <div className="overview-heading"><div><h2 id="overview-phases-heading">Research phases</h2><p>Find the inputs, deliverables, and review requirements for each phase.</p></div></div>
        <PhaseLinks />
      </section>
    </div>
  );
}
