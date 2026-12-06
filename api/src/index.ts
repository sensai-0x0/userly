// Process entrypoint: load config, build the container, serve HTTP, run the worker, and shut
// down gracefully on SIGINT/SIGTERM (stop accepting, finish in-flight jobs, close the DB).
import { createApp } from './app.ts';
import { ConfigError, loadEnv } from './config/env.ts';
import { createContainer } from './container.ts';
import { createWorker } from './jobs/worker.ts';

function main(): void {
  const env = loadEnv();
  const container = createContainer(env);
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
    container.db.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

try {
  main();
} catch (error) {
  if (error instanceof ConfigError) {
    process.stderr.write(`${error.message}\nSee api/.env.example for the required variables.\n`);
    process.exit(78);
  }
  throw error;
}
