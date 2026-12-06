// Opaque keyset cursors. A cursor encodes the (created_at, id) of the last item on a page, so
// pages stay stable while new rows are inserted. Clients must treat cursors as opaque.
import { z } from 'zod';
import { badRequest } from './errors.ts';

const cursorSchema = z.strictObject({ t: z.string().min(1), i: z.string().min(1) });
export type Cursor = z.infer<typeof cursorSchema>;

export interface Page<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null;
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')));
  } catch {
    throw badRequest('INVALID_CURSOR', 'The cursor is malformed or expired.');
  }
}

/** Build a page from `limit + 1` fetched rows, deriving the next cursor from the last kept row. */
export function toPage<T extends { created_at: string; id: string }>(rows: readonly T[], limit: number): Page<T> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > limit && last ? encodeCursor({ t: last.created_at, i: last.id }) : null,
  };
}
