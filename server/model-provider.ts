// Model provider selection. No model provider is bundled yet: adding one requires the official
// `@anthropic-ai/sdk` dependency, which needs the project owner's approval (see plans/STATE.md).
// Until then every run uses deterministic templates and says so in the UI and run records;
// nothing is presented as model-generated analysis (base.md §15).
import type { GenerationProvider } from './generation.ts';

export interface ProviderEnvironment {
  readonly USERLY_MODEL_PROVIDER?: string;
}

/**
 * Resolve the configured provider. Returns null (deterministic templates) unless a supported
 * provider is configured. An unsupported value fails fast at startup rather than silently.
 */
export function providerFromEnvironment(environment: ProviderEnvironment, registry: Readonly<Record<string, () => GenerationProvider>> = {}):
  GenerationProvider | null {
  const name = environment.USERLY_MODEL_PROVIDER?.trim();
  if (!name || name === 'none') return null;
  const factory = registry[name];
  if (!factory) throw new Error('USERLY_MODEL_PROVIDER "' + name + '" is not available in this build.');
  return factory();
}
