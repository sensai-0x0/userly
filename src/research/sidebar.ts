/**
 * Sidebar preference: open on wide screens, collapsed on narrow ones, and
 * remembered in the browser once the person chooses. Pure so it loads under
 * Node's test runner as well as in the browser.
 */

export const sidebarPreferenceKey = 'userly.sidebar.v1';

export type SidebarPreference = 'open' | 'collapsed';

interface Reader { getItem(key: string): string | null }
interface Writer { setItem(key: string, value: string): void }

/** The drawer starts closed on a narrow screen; a remembered choice only governs wide screens. */
export function readSidebarOpen(store: Reader | null | undefined, narrow: boolean): boolean {
  if (narrow) return false;
  try {
    if (store?.getItem(sidebarPreferenceKey) === 'collapsed') return false;
  } catch {
    // Storage can be blocked; the sidebar still works for this visit.
  }
  return true;
}

/** Remember the choice for the next visit. Storage is optional. */
export function writeSidebarOpen(store: Writer | null | undefined, open: boolean): void {
  try {
    store?.setItem(sidebarPreferenceKey, open ? 'open' : 'collapsed');
  } catch {
    // Storage can be blocked; the sidebar still works for this visit.
  }
}
