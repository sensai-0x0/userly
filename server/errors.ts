import type { ZodType } from 'zod';
import type { GateStatus } from '../src/workflow/contracts.ts';

/** A denied or invalid workflow request. HOLD = prerequisite missing, BLOCK = forbidden or structurally invalid. */
export class WorkflowError extends Error {
  readonly status: number;
  readonly code: string;
  readonly gate: Exclude<GateStatus, 'PASS'>;
  readonly missing: readonly string[];

  constructor(status: number, code: string, explanation: string, missing: readonly string[] = []) {
    super(explanation);
    this.name = 'WorkflowError';
    this.status = status;
    this.code = code;
    this.gate = status === 409 || status === 404 ? 'HOLD' : 'BLOCK';
    this.missing = missing;
  }
}

export function hold(code: string, message: string, missing: readonly string[] = []): never {
  throw new WorkflowError(409, code, message, missing);
}

export function block(code: string, message: string): never {
  throw new WorkflowError(403, code, message);
}

export function notFound(code: string, message: string): never {
  throw new WorkflowError(404, code, message);
}

export function parse<T>(contract: ZodType<T>, data: unknown): T {
  const outcome = contract.safeParse(data);
  if (!outcome.success) {
    const fields = [...new Set(outcome.error.issues.map((issue) => issue.path.join('.') || 'request'))];
    throw new WorkflowError(400, 'INVALID_CONTRACT', 'Check fields: ' + fields.join(', '), fields);
  }
  return outcome.data;
}
