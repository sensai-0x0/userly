// RF-02 consumer contract: the research API keeps tolerant readers for workflow-server responses,
// but every field it reads must exist in the workflow server's producer schema with a compatible type.
// This fails when the workflow contract drifts away from what the API depends on (ADR 0004).
import { describe, expect, test } from 'bun:test';
import { readerIncompatibilities } from '../../../src/workflow/contract-compat.ts';
import {
  apiError, commandResponse, findingsResponse, projectSummary, sessionResponse,
} from '../../../src/workflow/http-contracts.ts';
import { workflowReaders } from '../../src/workflow/http-gateway.ts';

const pairs = [
  ['session', workflowReaders.session, sessionResponse],
  ['project summary', workflowReaders.projectSummary, projectSummary],
  ['command', workflowReaders.command, commandResponse],
  ['findings', workflowReaders.findings, findingsResponse],
  ['error', workflowReaders.error, apiError],
] as const;

describe('workflow server contract as read by the research API', () => {
  for (const [name, reader, producer] of pairs) {
    test(`${name} reader accepts everything the workflow server produces`, () => {
      expect(readerIncompatibilities(reader, producer)).toEqual([]);
    });
  }
});
