import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import Markdown from 'react-markdown';
import { z } from 'zod';
import { Icon, type IconName } from './ui/Icon';

type Integration = { id: string; name: string; purpose: string; icon: IconName; builtIn?: boolean; provider?: string };
const categories: { label: string; services: Integration[] }[] = [
  { label: 'Repository', services: [
    { id: 'github', name: 'GitHub', purpose: 'Read public repositories at a pinned commit.', icon: 'repo', builtIn: true },
  ] },
  { label: 'Recruitment', services: [
    { id: 'attio', name: 'Attio', purpose: 'Manage research participants and panels.', icon: 'list' },
    { id: 'brevo', name: 'Brevo', purpose: 'Send research invitations and reminders.', icon: 'arrow' },
    { id: 'tally', name: 'Tally', purpose: 'Draft screeners and feedback forms.', icon: 'intake' },
  ] },
  { label: 'Interviews', services: [
    { id: 'cal-com', provider: 'cal', name: 'Cal.com', purpose: 'Schedule research sessions.', icon: 'clock' },
    { id: 'google-meet', name: 'Google Meet', purpose: 'Create meeting spaces for interviews.', icon: 'ring' },
    { id: 'koji', name: 'Koji', purpose: 'Import AI-moderated interview answers.', icon: 'compass' },
    { id: 'tldv', name: 'tl;dv', purpose: 'Import meeting notes and transcripts.', icon: 'drafts' },
  ] },
  { label: 'AI & analytics', services: [
    { id: 'claude', name: 'Claude', purpose: 'Draft synthesis and evaluate research outputs.', icon: 'spark' },
    { id: 'posthog', name: 'PostHog', purpose: 'Set up in-product surveys and analytics.', icon: 'graph' },
  ] },
  { label: 'Publishing & automation', services: [
    { id: 'notion', name: 'Notion', purpose: 'Publish approved findings to a workspace.', icon: 'book' },
    { id: 'make', name: 'Make', purpose: 'Run approved scenarios across services.', icon: 'cycle' },
  ] },
];

const guides = import.meta.glob('../../api/services/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const providerStatuses = z.array(z.object({
  provider: z.string(), enabled: z.boolean(), status: z.enum(['connected', 'disconnected', 'degraded', 'unknown']),
}));

export function IntegrationsModal({ operatorToken, onClose }: { operatorToken?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const [active, setActive] = useState(0);
  const [statuses, setStatuses] = useState<z.infer<typeof providerStatuses>>([]);
  useEffect(() => {
    if (!operatorToken) return;
    const request = new AbortController();
    void fetch('/api/integration-status', {
      headers: { Authorization: 'Bearer ' + operatorToken }, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(4000)]),
    }).then((response) => response.ok ? response.json() : undefined).then((value: unknown) => {
      const resolved = providerStatuses.safeParse(value);
      if (!request.signal.aborted && resolved.success) setStatuses(resolved.data);
    }).catch(() => {});
    return () => request.abort();
  }, [operatorToken]);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function moveTab(event: KeyboardEvent) {
    const last = categories.length - 1;
    const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!offset && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last : (active + offset + categories.length) % categories.length;
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <dialog ref={dialog} className="integrations-modal" aria-labelledby={id + '-title'}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <div className="integration-sheet">
        <header className="integration-heading">
          <span className="view-icon"><Icon name="cycle" size={22} /></span>
          <div><h2 id={id + '-title'}>Integrations</h2><p>Explore research tools and how to set them up.</p></div>
          <button type="button" className="icon-action" aria-label="Close integrations" onClick={onClose}><Icon name="close" /></button>
        </header>
        <div className="integration-tabs" role="tablist" aria-label="Integration categories" onKeyDown={moveTab}>
          {categories.map(({ label }, index) => (
            <button key={label} type="button" role="tab" id={id + '-tab-' + index} aria-controls={id + '-panel-' + index}
              aria-selected={active === index} tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)}
              ref={(element) => { tabs.current[index] = element; }}>{label}</button>
          ))}
        </div>
        {categories.map(({ label, services }, index) => (
          <div key={label} className="integration-panel" role="tabpanel" id={id + '-panel-' + index}
            aria-labelledby={id + '-tab-' + index} hidden={active !== index}>
            {services.map(({ id: service, name, purpose, icon, builtIn, provider }) => {
              const status = statuses.find((item) => item.provider === (provider ?? service));
              const configured = builtIn || status?.enabled;
              const label = builtIn || status?.status === 'connected' ? 'Active'
                : status?.status === 'degraded' ? 'Degraded' : status?.enabled ? 'Configured' : 'Server setup';
              const [description, setup] = guides['../../api/services/' + service + '.md'].split('\n## Setup\n');
              return (
                <details key={service} name={id + '-providers-' + index} className="integration-row" data-active={configured || undefined}>
                  <summary>
                    <span className="integration-icon"><Icon name={icon} size={19} /></span>
                    <span className="integration-name"><strong>{name}</strong><small>{purpose}</small></span>
                    <span className="integration-status">{label}</span>
                    <Icon name="chevron" size={14} />
                  </summary>
                  <div className="integration-guide">
                    <h3>About {name}</h3>
                    <Markdown>{description.replace(/^# [^\n]+\n+/, '')}</Markdown>
                    <h3>Setup</h3>
                    <Markdown components={{ a: (props) => <a {...props} target="_blank" rel="noreferrer" /> }}>
                      {setup}
                    </Markdown>
                    {builtIn && <a href="#studio/codebase">Open Repository snapshot</a>}
                  </div>
                </details>
              );
            })}
          </div>
        ))}
      </div>
    </dialog>
  );
}
