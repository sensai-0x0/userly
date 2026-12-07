/**
 * Theme preference: system by default, remembered per browser. The resolved
 * theme is applied to `data-theme` on the document element. Pure so it loads
 * under Node's test runner as well as in the browser.
 */

export const themePreferenceKey = 'userly.theme.v1';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface Reader { getItem(key: string): string | null }
interface Writer { setItem(key: string, value: string): void }

/** A stored choice wins; missing, invalid or blocked storage means system. */
export function readThemePreference(store: Reader | null | undefined): ThemePreference {
  try {
    const stored = store?.getItem(themePreferenceKey);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  } catch {
    // Storage can be blocked; system remains the safe default.
  }
  return 'system';
}

/** Remember the choice for the next visit. Storage is optional. */
export function writeThemePreference(store: Writer | null | undefined, preference: ThemePreference): void {
  try {
    store?.setItem(themePreferenceKey, preference);
  } catch {
    // Storage can be blocked; the choice still works for this visit.
  }
}

/** System follows the operating system; an explicit choice always wins. */
export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}
