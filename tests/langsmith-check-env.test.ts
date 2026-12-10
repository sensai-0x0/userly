// The LangSmith check can validate trace settings alone, ignoring the file's model mode and budget.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tracingOnlyEnvironment } from '../scripts/langsmith-env.ts';

test('tracing-only keeps LangSmith and approval settings and forces the credential-free mock', () => {
  const source = {
    LLM_MODE: 'anthropic', APP_ENV: 'production', LLM_DAILY_BUDGET_USD: '', ANTHROPIC_API_KEY: 'x',
    LANGSMITH_TRACING: 'true', LANGSMITH_API_KEY: 'k', LANGSMITH_PROJECT: 'p', USERLY_TRACE_EXPORT_APPROVED: 'true',
    LANGSMITH_ENDPOINT: 'https://eu.api.smith.langchain.com',
  };
  assert.deepEqual(tracingOnlyEnvironment(source), {
    LLM_MODE: 'mock', APP_ENV: 'development',
    LANGSMITH_TRACING: 'true', LANGSMITH_API_KEY: 'k', LANGSMITH_PROJECT: 'p', USERLY_TRACE_EXPORT_APPROVED: 'true',
    LANGSMITH_ENDPOINT: 'https://eu.api.smith.langchain.com',
  });
  assert.equal(source.LLM_MODE, 'anthropic', 'source is not mutated');
});
