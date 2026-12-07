// Per-user model preference. The key is the authenticated principal when connected
// and `local` otherwise. "Server default" is the absence of a stored value, so a
// deployment change reaches people who never overrode it; null means deterministic.
import { findModel, modelRefLabel, type PublicLlmCatalog } from './catalog.ts';
import type { ModelRef, ModelSelection } from './ref.ts';

export type ModelChoice = 'default' | 'deterministic' | ModelRef;

export const modelChoiceEvent = 'userly:model-choice';
const storageVersion = 1;
const prefix = 'userly:model-choice:v1:';

interface StoredChoice { v: number; provider: string | null; model: string | null }

export function principalKey(principal: string | null | undefined): string {
  return principal?.trim() || 'local';
}

export function storageKey(principal: string | null | undefined): string {
  return prefix + encodeURIComponent(principalKey(principal));
}

type StorageRead = Pick<Storage, 'getItem'>;
type StorageWrite = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Absent, malformed and stale entries all mean "use the deployment default". */
export function readModelChoice(storage: StorageRead, catalog: PublicLlmCatalog, principal: string | null | undefined): ModelChoice {
  let raw: string | null = null;
  try {
    raw = storage.getItem(storageKey(principal));
  } catch {
    return 'default';
  }
  if (!raw) return 'default';
  let stored: StoredChoice;
  try {
    stored = JSON.parse(raw) as StoredChoice;
  } catch {
    return 'default';
  }
  if (!stored || stored.v !== storageVersion) return 'default';
  if (stored.provider === null && stored.model === null) return 'deterministic';
  if (typeof stored.provider !== 'string' || typeof stored.model !== 'string') return 'default';
  return findModel(catalog, { provider: stored.provider, model: stored.model }) ? { provider: stored.provider, model: stored.model } : 'default';
}

export function writeModelChoice(
  storage: StorageWrite, catalog: PublicLlmCatalog, principal: string | null | undefined, choice: ModelChoice,
): void {
  const key = storageKey(principal);
  if (choice === 'default') {
    storage.removeItem(key);
    return;
  }
  const stored: StoredChoice = choice === 'deterministic'
    ? { v: storageVersion, provider: null, model: null }
    : { v: storageVersion, provider: choice.provider, model: choice.model };
  if (choice !== 'deterministic' && !findModel(catalog, choice)) {
    throw new Error('The selected model is not in the catalogue.');
  }
  storage.setItem(key, JSON.stringify(stored));
}

/** The command field: omit for the deployment default, null for templates, a pair for a model. */
export function requestModel(choice: ModelChoice): ModelSelection | undefined {
  return choice === 'default' ? undefined : choice === 'deterministic' ? null : choice;
}

export function refOf(choice: ModelChoice): ModelRef | null | undefined {
  return choice === 'default' ? undefined : choice === 'deterministic' ? null : choice;
}

export function choiceLabel(catalog: PublicLlmCatalog, choice: ModelChoice): string {
  if (choice === 'default') return 'Server default';
  if (choice === 'deterministic') return 'Deterministic templates';
  return modelRefLabel(catalog, choice);
}
