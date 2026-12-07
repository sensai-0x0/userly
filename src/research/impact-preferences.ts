/**
 * Saved view preferences for Product impact (v1.1 FE-07). A preference is a display choice
 * kept in this browser only: never study data, never sent anywhere. Reading fails safe to
 * the default when storage is unavailable or holds something unexpected.
 */
export interface ImpactPreferences { readonly openAllSteps: boolean }

export const defaultPreferences: ImpactPreferences = { openAllSteps: false };
const key = 'userly.impact.view.v1';

interface StorageLike { getItem(name: string): string | null; setItem(name: string, value: string): void }

const browserStorage = (): StorageLike | undefined => (typeof localStorage === 'undefined' ? undefined : localStorage);

export function readPreferences(storage: StorageLike | undefined = browserStorage()): ImpactPreferences {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(key) ?? 'null');
    if (parsed && typeof parsed === 'object' && typeof (parsed as { openAllSteps?: unknown }).openAllSteps === 'boolean') {
      return { openAllSteps: (parsed as { openAllSteps: boolean }).openAllSteps };
    }
  } catch {
    // Unreadable storage keeps the default view.
  }
  return defaultPreferences;
}

/** Returns the saved preferences, or the defaults when storage refuses the write. */
export function writePreferences(next: ImpactPreferences, storage: StorageLike | undefined = browserStorage()): ImpactPreferences {
  try {
    storage?.setItem(key, JSON.stringify({ openAllSteps: next.openAllSteps }));
    return next;
  } catch {
    return next;
  }
}
