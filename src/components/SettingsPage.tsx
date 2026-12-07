import { lazy, Suspense, useEffect, useRef } from 'react';
import { engineeringItems } from '@src/navigation';
import type { RuntimeSession } from '@src/research/runtime-client';
import type { ThemePreference } from '@src/theme';
import { LinkCards } from './AreaPages';
import { Icon } from './ui/Icon';
import { StudioConnect } from './workspace/StudioConnect';

const IntegrationsModal = lazy(() => import('./IntegrationsModal').then((module) => ({ default: module.IntegrationsModal })));

export function SettingsPage({ view, session, studyId, onSession, reduceMotion, onReduceMotion, theme, onTheme }: {
  view: string;
  session: RuntimeSession | null;
  studyId?: string;
  onSession: (session: RuntimeSession | null) => void;
  reduceMotion: boolean;
  onReduceMotion: (enabled: boolean) => void;
  theme: ThemePreference;
  onTheme: (theme: ThemePreference) => void;
}) {
  const application = view !== 'index';
  const trigger = useRef<HTMLAnchorElement>(null);
  const previousView = useRef(view);
  useEffect(() => {
    if (previousView.current === 'integrations' && view === 'application') trigger.current?.focus({ preventScroll: true });
    previousView.current = view;
  }, [view]);

  function closeIntegrations() {
    window.location.replace('#settings/application');
  }

  return (
    <div className="area-page settings-page">
      <header className="view-heading">
        <span className="view-icon"><Icon name="server" size={22} /></span>
        <div><h1>Settings</h1><p>Manage your preferences, credentials and integrations.</p></div>
      </header>
      <nav className="settings-switch" aria-label="Settings view">
        <a href="#settings" aria-current={!application ? 'page' : undefined}>User</a>
        <a href="#settings/application" aria-current={application ? 'page' : undefined}>Application</a>
      </nav>
      {application ? (
        <>
          <section className="settings-group" aria-labelledby="settings-services">
            <h2 id="settings-services">Services</h2>
            <div className="settings-row">
              <div><h3>Integrations</h3><p>Browse providers and their setup instructions.</p></div>
              <a ref={trigger} className="button-quiet" href="#settings/integrations" aria-haspopup="dialog">Manage integrations</a>
            </div>
            <div className="settings-row">
              <div><h3>Models</h3><p>Choose the language model used for documentation synthesis.</p></div>
              <a className="button-quiet" href="#settings/models">Choose a model</a>
            </div>
            <div className="settings-row">
              <div><h3>Workflow service</h3><p>{session ? 'Connected to ' + session.projectId : 'Connect a project to inspect its phases, records and history.'}</p></div>
              <a className="button-quiet" href="#settings/workflow">Open workflow service</a>
            </div>
          </section>
          <section className="settings-group" aria-labelledby="settings-api-keys">
            <h2 id="settings-api-keys">API keys</h2>
            <div className="settings-row">
              <div><h3>Provider credentials</h3><p>Set provider keys in the research service’s environment. Each integration lists the required values.</p></div>
              <Icon name="lock" size={19} />
            </div>
            <div className="settings-row">
              <div><h3>Local enhancement model</h3><p>Run Ollama with <code>OLLAMA_NO_CLOUD=1</code> and set <code>USERLY_ENHANCEMENT_MODEL</code> to an installed model in the workflow service environment.</p></div>
              <a className="button-quiet" href="https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features" target="_blank" rel="noreferrer">Ollama setup</a>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="settings-group" aria-labelledby="settings-preferences">
            <h2 id="settings-preferences">Preferences</h2>
            <div className="settings-row">
              <div><h3>Appearance</h3><p>Choose how Userly looks in this browser. System follows your device setting.</p></div>
              <div className="segmented" role="group" aria-label="Theme">
                {(['system', 'light', 'dark'] as const).map((value) => (
                  <button key={value} type="button" aria-pressed={theme === value} onClick={() => onTheme(value)}>
                    {value === 'system' ? 'System' : value === 'light' ? 'Light' : 'Dark'}
                  </button>
                ))}
              </div>
            </div>
            <label className="settings-row settings-toggle">
              <span><strong>Reduce motion</strong><small>Minimise animation across Userly on this device.</small></span>
              <input type="checkbox" role="switch" aria-label="Reduce motion" checked={reduceMotion} onChange={(event) => onReduceMotion(event.target.checked)} />
            </label>
          </section>
          <section className="settings-group" aria-labelledby="settings-session">
            <h2 id="settings-session">API access</h2>
            {session ? (
              <div className="settings-row">
                <div><h3>Workflow credential</h3><p>Connected to {session.projectId} for this tab.</p></div>
                <button type="button" className="button-quiet" onClick={() => onSession(null)}>Disconnect</button>
              </div>
            ) : <StudioConnect onConnect={onSession} studyId={studyId} />}
          </section>
        </>
      )}
      <details className="work-details developer-reference">
        <summary>Developer reference</summary>
        <LinkCards items={engineeringItems} label="Developer reference" />
      </details>
      {view === 'integrations' && <Suspense fallback={<p role="status">Loading integrations…</p>}>
        <IntegrationsModal operatorToken={session?.role === 'operator' ? session.token : undefined} onClose={closeIntegrations} />
      </Suspense>}
    </div>
  );
}
