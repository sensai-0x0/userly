import type { ServerResponse } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import type { LlmEvent } from '../src/workflow/llm-http-contracts.ts';
import type { RunRecord } from '../src/workflow/runs.ts';
import { WorkflowError } from './errors.ts';
import type { InvocationScope } from './llm-domain.ts';
import type { SqliteInvocationStore } from './llm-sqlite-store.ts';

function channel(scope: InvocationScope, runId: string): string {
  return scope.tenantId + '/' + scope.projectId + '/' + runId;
}

/** Durable events resume from SQLite. Only connected clients can see provisional text. */
export class RunStreams {
  readonly #subscribers = new Map<string, Set<LlmEvent[]>>();
  readonly #store: SqliteInvocationStore;
  #connections = 0;

  constructor(store: SqliteInvocationStore) {
    this.#store = store;
  }

  delta(scope: InvocationScope, runId: string, taskId: string, text: string): void {
    const listeners = this.#subscribers.get(channel(scope, runId));
    if (!listeners || !text) return;
    let event: LlmEvent;
    try {
      event = this.#store.appendEvent(scope, runId, {
        type: 'text.delta', durability: 'provisional', at: new Date().toISOString(), data: { taskId, text },
      });
    } catch {
      // Provisional delivery may be dropped. Durable run writes still use the normal transaction.
      return;
    }
    for (const pending of listeners) {
      pending.push(event);
      if (pending.length > 16) pending.shift();
    }
  }

  async open(response: ServerResponse, scope: InvocationScope, runId: string, after: number, getRun: () => Promise<RunRecord | null>) {
    if (response.destroyed) return;
    if (after > this.#store.lastEventSequence(scope, runId)) {
      throw new WorkflowError(400, 'INVALID_EVENT_CURSOR', 'The cursor is ahead of this run. Load the run status to recover.');
    }
    const key = channel(scope, runId);
    const listeners = this.#subscribers.get(key) ?? new Set<LlmEvent[]>();
    if (this.#connections >= 64 || listeners.size >= 8) {
      throw new WorkflowError(429, 'STREAM_LIMIT', 'Too many event streams are open. Reconnect shortly.');
    }
    const pending: LlmEvent[] = [];
    const controller = new AbortController();
    const close = () => controller.abort();
    response.once('close', close);
    listeners.add(pending);
    this.#subscribers.set(key, listeners);
    this.#connections += 1;
    try {
      response.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform',
        'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no',
      });
      response.write('retry: 1000\n\n');
      const deadline = Date.now() + 25_000;
      let lastHeartbeat = Date.now();
      while (!controller.signal.aborted && Date.now() < deadline) {
        // Read status first. A terminal status guarantees its events are already committed.
        const run = await getRun();
        if (!run || controller.signal.aborted) break;
        const active = run.status === 'running' || run.status === 'waiting';
        const durable = this.#store.listEvents(scope, runId, after);
        const pageEnd = durable.length === 100 ? durable[99].sequence : Infinity;
        const volatile = pending.filter(({ sequence }) => sequence > after && sequence <= pageEnd);
        pending.splice(0, pending.length, ...pending.filter(({ sequence }) => sequence > pageEnd));
        const events = [...durable, ...volatile].sort((a, b) => a.sequence - b.sequence);
        for (const event of events) {
          const id = event.durability === 'durable' ? 'id: ' + event.sequence + '\n' : '';
          if (!response.write(id + 'event: ' + event.type + '\ndata: ' + JSON.stringify(event) + '\n\n')) return;
          after = event.sequence;
        }
        if (durable.length === 100) continue;
        if (!active) break;
        if (Date.now() - lastHeartbeat >= 10_000) {
          if (!response.write(': keep-alive\n\n')) return;
          lastHeartbeat = Date.now();
        }
        await delay(100, undefined, { signal: controller.signal });
      }
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      response.off('close', close);
      listeners.delete(pending);
      if (!listeners.size) this.#subscribers.delete(key);
      this.#connections -= 1;
      if (!response.destroyed) response.end();
    }
  }
}
