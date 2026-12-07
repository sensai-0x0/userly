// Deterministic field transforms for the shared processing capability. Each transform either
// returns a normalised value or reports failure; it never guesses or silently coerces.
// null and undefined mean "unknown" and pass through as null.

export const transforms = ['none', 'trim', 'lowercase', 'split-lines', 'iso-date', 'enum', 'integer'] as const;
export type Transform = (typeof transforms)[number];

export type TransformOutcome = { readonly ok: true; readonly value: unknown } | { readonly ok: false };

const ok = (value: unknown): TransformOutcome => ({ ok: true, value });
const fail: TransformOutcome = { ok: false };
const isoDay = /^\d{4}-\d{2}-\d{2}$/;
const isoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function splitLines(value: unknown): TransformOutcome {
  const lines = typeof value === 'string' ? value.split(/\r?\n/) : Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : null;
  return lines === null ? fail : ok(lines.map((line) => line.trim()).filter((line) => line !== ''));
}

function isoDate(value: unknown): TransformOutcome {
  if (typeof value !== 'string' || !(isoDay.test(value) || isoDateTime.test(value))) return fail;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fail : ok(parsed.toISOString());
}

function enumValue(value: unknown, values: readonly string[] | undefined): TransformOutcome {
  if (typeof value !== 'string' || values === undefined) return fail;
  const normalised = value.trim().toLowerCase();
  return values.includes(normalised) ? ok(normalised) : fail;
}

function integer(value: unknown): TransformOutcome {
  if (typeof value === 'number') return Number.isInteger(value) ? ok(value) : fail;
  return typeof value === 'string' && /^-?\d+$/.test(value.trim()) ? ok(Number(value.trim())) : fail;
}

export function applyTransform(transform: Transform, value: unknown, values?: readonly string[]): TransformOutcome {
  if (value === null || value === undefined) return ok(null);
  switch (transform) {
    case 'none': return ok(value);
    case 'trim': return typeof value === 'string' ? ok(value.trim()) : fail;
    case 'lowercase': return typeof value === 'string' ? ok(value.trim().toLowerCase()) : fail;
    case 'split-lines': return splitLines(value);
    case 'iso-date': return isoDate(value);
    case 'enum': return enumValue(value, values);
    case 'integer': return integer(value);
  }
}
