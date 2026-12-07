// Capability registry (RF-07). A capability is a registered, typed handler: its definition is
// validated against the capability contract, its input is schema-checked before dispatch, and it
// reports an assessment the parent graph routes on deterministically. Handlers never import a
// provider SDK; model use goes through the intelligence port.
import type { z } from 'zod';
import { capabilityDefinition, type Activation, type CapabilityDefinition } from '../../src/workflow/capability-contracts.ts';
import type { Principal } from '../auth.ts';

export interface Assessment {
  readonly status: 'PASS' | 'HOLD' | 'BLOCK';
  readonly reasons: readonly string[];
  readonly stage: string | null;
  /** A human decision is required before commit, even when the status is PASS. */
  readonly needsHuman: boolean;
  readonly outcomes: readonly string[];
  /** A bounded proposal kept in graph state, so approval commits exactly what was reviewed. */
  readonly proposal?: unknown;
}

export interface CommitResult {
  readonly eventType: string;
  readonly changeRef: { readonly entity: string; readonly id: string; readonly revision: number };
}

export interface CapabilityContext {
  readonly activation: Activation;
  readonly principal: Principal;
  readonly input: unknown;
}

export interface CapabilityHandler {
  /** The routing name callers activate, for example `shared.processing`. */
  readonly id: string;
  readonly definition: CapabilityDefinition;
  readonly input: z.ZodType;
  /** Re-run the assessment as the reviewer after approval (deterministic handlers only). */
  readonly reassessOnApproval: boolean;
  assess(context: CapabilityContext): Promise<Assessment>;
  commit(context: CapabilityContext & { readonly assessment: Assessment }): Promise<CommitResult>;
}

export class CapabilityRegistry {
  readonly #handlers = new Map<string, CapabilityHandler>();

  constructor(handlers: readonly CapabilityHandler[]) {
    for (const handler of handlers) {
      if (this.#handlers.has(handler.id)) throw new Error(`CAPABILITY_DUPLICATE: "${handler.id}" is registered twice.`);
      if (!capabilityDefinition.safeParse(handler.definition).success) {
        throw new Error(`CAPABILITY_DEFINITION_INVALID: "${handler.id}" does not match the capability contract.`);
      }
      this.#handlers.set(handler.id, handler);
    }
  }

  get(id: string): CapabilityHandler | null {
    return this.#handlers.get(id) ?? null;
  }

  ids(): string[] {
    return [...this.#handlers.keys()].sort();
  }
}
