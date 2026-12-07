// Process entrypoint: load config, build the container, verify the workflow service credential,
// serve HTTP, run the worker, and shut down gracefully on SIGINT/SIGTERM (stop accepting, finish
// in-flight jobs, close the store).
import { createApp } from './app.ts';
import { ConfigError, loadEnv } from './config/env.ts';
import { createContainer } from './container.ts';
import { createWorker } from './jobs/worker.ts';
import { verifyServiceCredential } from './workflow/service-credential.ts';

async function main(): Promise<void> {
  const env = loadEnv();
  if (env.ANTHROPIC_API_KEY) throw new ConfigError(['ANTHROPIC_API_KEY (inject into the workflow server)']);
  const container = createContainer(env);
  if ((await verifyServiceCredential(container.workflow, env.WORKFLOW_SERVICE_TOKEN)) === 'unverified') {
    container.logger.warn('workflow server unreachable at boot; the service credential will be checked by the first job');
  }
  const worker = createWorker(container);
  const app = createApp(container, { workerRunning: () => worker.running });

  const server = Bun.serve({ hostname: env.HOST, port: env.PORT, fetch: app.fetch, idleTimeout: 30 });
  if (env.WORKER_ENABLED) worker.start();
  container.logger.info({ url: server.url.toString(), env: env.NODE_ENV }, 'research api listening');

  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    container.logger.info({ signal }, 'shutting down');
    await server.stop();
    await worker.stop();
    await container.store.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

try {
  await main();
} catch (error) {
  if (error instanceof ConfigError) {
    process.stderr.write(`${error.message}\nSee api/.env.example for the required variables.\n`);
    process.exit(78);
  }
  throw error;
}
