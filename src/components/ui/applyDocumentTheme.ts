import type { ResolvedTheme } from '@src/theme';

/** Present on <html> for the single frame in which the theme changes; see motion.css. */
export const themeSwitchingAttribute = 'data-theme-switching';

/**
 * Apply the resolved theme to the document and keep the browser chrome colour in
 * step. Per-element colour transitions are suppressed for the switch, so every
 * surface changes together instead of some fading while others snap.
 */
export function applyDocumentTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return syncThemeColor(root);
  root.setAttribute(themeSwitchingAttribute, '');
  root.dataset.theme = theme;
  syncThemeColor(root); // reading computed style flushes the new colours without transitions
  requestAnimationFrame(() => root.removeAttribute(themeSwitchingAttribute));
}

function syncThemeColor(root: HTMLElement): void {
  const canvas = getComputedStyle(root).getPropertyValue('--canvas').trim();
  if (canvas) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas);
}
