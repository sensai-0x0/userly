import assert from 'node:assert/strict';
import test from 'node:test';
import { httpContract } from '../src/workflow/http-contracts.ts';
import { newProjectInput, registeredProjectArtifact, userProfileInput } from '../src/workflow/project-catalog.ts';

test('the New Project contract requires intent and leaves project ownership to the server', () => {
  const interview = { key: 'start-1', name: 'Checkout', researchGoal: 'Find where customers abandon checkout',
    description: null, development: { frontendFramework: 'Vite', backendFramework: null, frontendLanguage: 'TypeScript', backendLanguage: null } };
  assert.equal(newProjectInput.safeParse(interview).success, true);
  assert.equal(newProjectInput.safeParse({ ...interview, researchGoal: ' ' }).success, false);
  assert.equal(newProjectInput.safeParse({ ...interview, ownerId: 'other' }).success, false);
  assert.equal(userProfileInput.safeParse({ displayName: 'Alex', roleTitle: null, userId: 'other' }).success, false);
  assert.equal(httpContract().projectCatalog.version, 'project-catalog-1');
});

test('the artifact record validates byte provenance and omits internal storage paths', () => {
  const record = {
    id: 'artifact-1', projectId: 'project-1', userId: 'alex', experimentId: null,
    filename: 'findings.md', mediaType: 'text/markdown', byteLength: 7, sha256: 'a'.repeat(64),
    createdAt: '2026-12-07T06:00:00.000Z',
  };
  assert.equal(registeredProjectArtifact.safeParse(record).success, true);
  assert.equal(registeredProjectArtifact.safeParse({ ...record, filename: '../findings.md' }).success, false);
  assert.equal(registeredProjectArtifact.safeParse({ ...record, sha256: 'unknown' }).success, false);
  assert.equal(registeredProjectArtifact.safeParse({ ...record, storagePath: 'private/1' }).success, false);
});
