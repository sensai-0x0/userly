// RF-02: documentation drift guards. The route table in docs/CONTRACTS.md must list every
// workflow-server route, and the lifecycle table in plans/STATE.md must list every phase the
// machine defines with its gate and initial state.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { phases, workflow } from '../src/workflow/machine.ts';

const read = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('every workflow-server route is documented in the CONTRACTS route table', () => {
  const contracts = read('docs/CONTRACTS.md');
  const routes = [
    'GET /health', 'GET /health/ready', 'GET /models', 'GET /contracts', 'GET /contracts/lifecycle', 'GET /session',
    'POST /projects', 'GET /projects/:id', 'GET /projects/:id/phases/:phase', 'GET /projects/:id/artifacts',
    'GET /projects/:id/artifacts/:artifactId', 'GET /projects/:id/evidence/:evidenceId', 'GET /projects/:id/revision-targets/:artifactId',
    'GET /projects/:id/journal', 'GET /projects/:id/audit', 'GET /projects/:id/findings',
    'POST /projects/:id/assess', 'POST /projects/:id/commands', 'POST /projects/:id/assistance',
  ];
  const missing = routes.filter((route) => !contracts.includes('`' + route + '`'));
  assert.deepEqual(missing, []);
});

test('the STATE lifecycle table lists every machine phase with its gate and initial state', () => {
  const state = read('plans/STATE.md');
  const missing = phases.filter((phase) => {
    const { label, gate, initial } = workflow[phase];
    return !state.includes(`| ${label} | ${gate} | \`${initial}\` |`);
  });
  assert.deepEqual(missing, []);
});
