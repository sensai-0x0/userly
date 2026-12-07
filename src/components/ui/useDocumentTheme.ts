import { useSyncExternalStore } from 'react';
import type { ResolvedTheme } from '@src/theme';

function subscribe(update: () => void) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function snapshot(): ResolvedTheme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** The theme currently applied to the document, for components that cannot read CSS variables. */
export function useDocumentTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribe, snapshot);
}
