import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { principalsConfig } from './auth.ts';
import { localProvider } from './assistance.ts';
import { createWorkflowServer } from './http.ts';
import { WorkflowRunner } from './runner.ts';
import { SqliteStore } from './sqlite-store.ts';

const configPath = process.env.USERLY_PRINCIPALS;
if (!configPath) {
  console.error('Set USERLY_PRINCIPALS to the path of a local bearer-principal JSON file.');
  process.exit(1);
}

const configuration = (() => {
  try {
    return principalsConfig.parse(JSON.parse(readFileSync(configPath, 'utf8')));
  } catch {
    console.error('The principal file could not be read or failed validation.');
    process.exit(1);
  }
})();

process.umask(0o077);
const store = new SqliteStore(process.env.USERLY_DB || join(homedir(), '.local', 'share', 'userly', 'workflow.sqlite'));
const assistance = process.env.USERLY_ASSISTANCE === 'local' ? localProvider : null;
const server = createWorkflowServer(new WorkflowRunner(store), configuration, assistance);

server.listen(4176, '127.0.0.1', () => {
  console.log('Userly workflow API listening at http://127.0.0.1:4176/api/v1');
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => void store.close()));
}
