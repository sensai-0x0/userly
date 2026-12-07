import type { ReactNode } from 'react';
import { areaTabs, engineeringItems, libraryItems, settingsItems, type NavItem } from '@src/navigation';
import { activitiesByPurpose } from '@src/research/capabilities';
import type { ToolId } from '@src/research/progress';
import type { Area } from '@src/routes';
import type { ThemePreference } from '@src/theme';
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

function LinkCards({ items, label }: { items: readonly NavItem[]; label: string }) {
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

export function SettingsIndex({ theme, onTheme }: {
  theme: ThemePreference; onTheme: (theme: ThemePreference) => void;
}) {
  return (
    <div className="area-page">
      <PageHeading icon="server" title="Settings" detail="Connections, model choice, appearance and developer reference." />
      <LinkCards items={settingsItems} label="Settings" />
      <section className="work-card appearance-card" aria-labelledby="appearance-heading">
        <div className="work-heading">
          <div><h2 id="appearance-heading">Appearance</h2><p>Choose how Userly looks in this browser.</p></div>
        </div>
        <div className="work-content">
          <div className="segmented" role="group" aria-label="Theme">
            {(['system', 'light', 'dark'] as const).map((value) => (
              <button key={value} type="button" aria-pressed={theme === value} onClick={() => onTheme(value)}>
                {value === 'system' ? 'System' : value === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
          <p className="area-note">System follows your device setting.</p>
        </div>
      </section>
      <details className="work-details developer-reference">
        <summary>Developer reference</summary>
        <p className="area-note">Written for the people building Userly. You do not need it to run a study.</p>
        <LinkCards items={engineeringItems} label="Developer reference" />
      </details>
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
      <p className="area-note">Provider details are in <a href="#settings/integrations">Settings › Research integrations</a>.</p>
    </div>
  );
}

export function IntegrationsSettings() {
  return (
    <div className="area-page">
      <PageHeading icon="cycle" title="Research integrations" detail="Activities the research service can run, grouped by what they help you learn." />
      <p className="work-note">
        None of these are connected to this workspace yet. The research service implements them with fake providers in testing only.
        No participant data or provider credentials are stored in this browser.
      </p>
      {activitiesByPurpose().map((group) => (
        <section key={group.purpose} className="work-card" aria-labelledby={'purpose-' + group.purpose}>
          <div className="work-heading"><div><h2 id={'purpose-' + group.purpose}>{group.title}</h2><p>{group.question}</p></div></div>
          <ul className="work-content data-list">
            {group.activities.map((activity) => (
              <li key={activity.id}>
                <div><strong>{activity.title}</strong><span>{activity.summary}</span></div>
                <span className="work-badge" data-tone="neutral">Not connected</span>
                <details className="work-details">
                  <summary>Technical details</summary>
                  <dl className="detail-list">
                    <div><dt>Providers</dt><dd>{activity.providers.join(', ')}</dd></div>
                    <div><dt>Consent needed for</dt><dd>{activity.consent.join(', ')}</dd></div>
                    <div><dt>Operations</dt><dd><code>{activity.operations.join(', ')}</code></dd></div>
                  </dl>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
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
