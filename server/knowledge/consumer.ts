// Outbox consumer for knowledge propagation (RF-08). Committed domain events are delivered at least
// once; this consumer reconciles that to exactly-once effect by remembering handled event IDs and
// acknowledging only after propagation succeeds. A failure leaves the event pending for retry.
import type { DomainEvent } from '../../src/workflow/capability-contracts.ts';
import type { EventOutbox } from '../ports/event-outbox.ts';
import { propagateChange, type ImpactReport } from './propagation.ts';
import type { MemoryKnowledgeStore } from './store.ts';

export interface KnowledgeConsumerDeps {
  readonly outbox: EventOutbox;
  readonly knowledge: MemoryKnowledgeStore;
  /** Facts the committed change establishes (read from the committed record, never inferred). */
  readonly factsOf: (event: DomainEvent) => Promise<Readonly<Record<string, unknown>>>;
}

export interface KnowledgeConsumer {
  handle(event: DomainEvent): Promise<ImpactReport | null>;
  drain(tenantId: string): Promise<ImpactReport[]>;
}

export function createKnowledgeConsumer({ outbox, knowledge, factsOf }: KnowledgeConsumerDeps): KnowledgeConsumer {
  const handled = new Set<string>();

  async function handle(event: DomainEvent): Promise<ImpactReport | null> {
    if (handled.has(event.eventId)) return null;
    const { tenantId, projectId } = event.scope;
    const facts = knowledge.get(tenantId, projectId, event.changeRef.id) ? await factsOf(event) : {};
    const report = propagateChange(knowledge, { tenantId, projectId, id: event.changeRef.id, revision: event.changeRef.revision, facts });
    handled.add(event.eventId);
    return report;
  }

  return {
    handle,
    async drain(tenantId) {
      const reports: ImpactReport[] = [];
      for (const event of await outbox.pending(tenantId)) {
        const report = await handle(event);
        if (report) reports.push(report);
        await outbox.markDelivered(tenantId, event.eventId);
      }
      return reports;
    },
  };
}
