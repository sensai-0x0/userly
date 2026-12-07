export type StorageErrorCode =
  | 'PROJECT_EXISTS'
  | 'REVISION_CONFLICT'
  | 'IDEMPOTENCY_CONFLICT'
  | 'APPROVAL_TARGET_CHANGED';

export class StorageConflictError extends Error {
  readonly code: StorageErrorCode;
  readonly missing: readonly string[];

  constructor(code: StorageErrorCode, message: string, missing: readonly string[] = []) {
    super(message);
    this.name = 'StorageConflictError';
    this.code = code;
    this.missing = missing;
  }
}

export function pgErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  if ('code' in error && typeof error.code === 'string') return error.code;
  if ('cause' in error && typeof error.cause === 'object' && error.cause !== null && 'code' in error.cause) {
    return typeof error.cause.code === 'string' ? error.cause.code : null;
  }
  return null;
}

export function pgConstraintName(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  if ('constraint_name' in error && typeof error.constraint_name === 'string') return error.constraint_name;
  if (
    'cause' in error &&
    typeof error.cause === 'object' &&
    error.cause !== null &&
    'constraint_name' in error.cause &&
    typeof error.cause.constraint_name === 'string'
  ) {
    return error.cause.constraint_name;
  }
  return null;
}

export function isPgUniqueViolation(error: unknown): boolean {
  return pgErrorCode(error) === '23505';
}
