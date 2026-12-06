import { Icon } from './Icon';

export interface Notice {
  text: string;
  error: boolean;
  /** Optional follow-up the user is likely to want after this change. */
  action?: { href: string; label: string };
}

/**
 * Visual toast. Announcements go through the separate live regions in App so
 * screen readers hear each message once, independent of this element's lifecycle.
 */
export function Toast({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  return (
    <div className="app-toast" data-error={notice.error}>
      <span className="toast-icon"><Icon name={notice.error ? 'info' : 'done'} size={17} /></span>
      <span className="toast-text">{notice.text}</span>
      {notice.action && <a className="toast-action" href={notice.action.href} onClick={onDismiss}>{notice.action.label}</a>}
      <button type="button" className="icon-action" aria-label="Dismiss notification" onClick={onDismiss}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
