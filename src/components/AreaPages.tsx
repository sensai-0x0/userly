import type { ReactNode } from 'react';
import { areaTabs, libraryItems, type NavItem } from '@src/navigation';
import { activitiesByPurpose } from '@src/research/capabilities';
import type { ToolId } from '@src/research/progress';
import type { Area } from '@src/routes';
import { Icon } from './ui/Icon';

/** Views inside an area. Tools that are not useful yet are named, not hidden silently. */
export function AreaTabs({ area, view, tools, label }: { area: Area; view: string; tools: readonly ToolId[]; label: string }) {
  const { visible, hidden } = areaTabs(area, tools);
  if (visible.length + hidden.length < 2) return null;
  return (
    <div className="area-tabs-row">
      <nav className="area-tabs" aria-label={label + ' views'}>
        {visible.map((tab) => (
          <a key={tab.view} href={tab.href} aria-current={tab.view === view ? 'page' : undefined}>
            <Icon name={tab.icon} size={16} />{tab.label}
          </a>
        ))}
      </nav>
      {hidden.length > 0 && (
        <p className="area-hint">{hidden.map((tab) => tab.label).join(' and ')} {hidden.length > 1 ? 'open' : 'opens'} once you frame the study.</p>
      )}
    </div>
  );
}

function PageHeading({ icon, title, detail, children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; detail: string; children?: ReactNode }) {
  return (
    <header className="view-heading">
      <span className="view-icon"><Icon name={icon} size={22} /></span>
      <div><h1>{title}</h1><p>{detail}</p></div>
      {children}
    </header>
  );
}

export function LinkCards({ items, label }: { items: readonly NavItem[]; label: string }) {
  return (
    <ul className="link-cards" aria-label={label}>
      {items.map((item) => (
        <li key={item.href}>
          <a href={item.href}>
            <Icon name={item.icon} size={20} />
            <span><strong>{item.label}</strong><small>{item.detail}</small></span>
            <Icon name="chevron" size={15} />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function LibraryIndex() {
  return (
    <div className="area-page">
      <PageHeading icon="book" title="Library" detail="Reference material for how research is done here. Nothing in the library changes your study." />
      <section aria-labelledby="library-research"><h2 id="library-research" className="area-subhead">Research guides</h2>
        <LinkCards items={libraryItems} label="Research guides" />
      </section>
    </div>
  );
}

/** Research activities by purpose. Providers stay behind a disclosure: the purpose is what matters. */
export function ResearchActivities() {
  return (
    <div className="area-page">
      <PageHeading icon="compass" title="Research activities" detail="What you can run to learn more, grouped by the question each one answers." />
      <p className="work-note">
        These activities need the research service, which is not connected to this workspace. Nothing here contacts participants.
        You can still draft the plan for each one in <a href="#studio/artifacts">Research drafts</a>.
      </p>
      <ol className="purpose-list">
        {activitiesByPurpose().map((group) => (
          <li key={group.purpose}>
            <h2 className="area-subhead">{group.title}</h2>
            <p className="area-note">{group.question}</p>
            <ul className="link-cards">
              {group.activities.map((activity) => (
                <li key={activity.id} className="activity-card">
                  <strong>{activity.title}</strong>
                  <small>{activity.summary}</small>
                  <span className="work-badge" data-tone="neutral">Not connected</span>
                  <small>Needs consent for {activity.consent.join(', ')}.</small>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="area-note">Provider details are in <a href="#settings/integrations">Settings → Application → Integrations</a>.</p>
    </div>
  );
}

export function NotFound({ hash }: { hash: string }) {
  return (
    <div className="area-page">
      <PageHeading icon="info" title="Page not found" detail="This address does not match a page in Userly. Nothing was changed." />
      <section className="empty-panel" aria-labelledby="not-found-heading">
        <h2 id="not-found-heading">Where to go next</h2>
        <p>The address <code>{hash || '#'}</code> may come from an old bookmark. Go home, or press ⌘ K or Ctrl K to search.</p>
        <a className="button-primary" href="#home">Go to Home</a>
      </section>
    </div>
  );
}
