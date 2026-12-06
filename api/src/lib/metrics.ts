// Prometheus metrics (prom-client). A per-container registry keeps tests isolated.
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

export interface Metrics {
  readonly registry: Registry;
  readonly httpDuration: Histogram<'method' | 'route' | 'status'>;
  readonly jobsTotal: Counter<'kind' | 'outcome'>;
  readonly jobDuration: Histogram<'kind'>;
  readonly webhooksTotal: Counter<'provider' | 'outcome'>;
  readonly workerActive: Gauge;
}

export function createMetrics(): Metrics {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  return {
    registry,
    httpDuration: new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration by route template.',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [registry],
    }),
    jobsTotal: new Counter({ name: 'jobs_total', help: 'Jobs processed by outcome.', labelNames: ['kind', 'outcome'], registers: [registry] }),
    jobDuration: new Histogram({
      name: 'job_duration_seconds',
      help: 'Job handler duration.',
      labelNames: ['kind'],
      buckets: [0.1, 0.5, 1, 5, 15, 30, 60, 120, 300],
      registers: [registry],
    }),
    webhooksTotal: new Counter({
      name: 'webhooks_total',
      help: 'Inbound webhooks by outcome.',
      labelNames: ['provider', 'outcome'],
      registers: [registry],
    }),
    workerActive: new Gauge({ name: 'worker_active_jobs', help: 'Jobs currently executing.', registers: [registry] }),
  };
}
