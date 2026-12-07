// RF-02: a deterministic reader/producer compatibility check. A tolerant reader is compatible with a
// producer when every value the producer can emit is accepted by the fields the reader declares.
import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { readerIncompatibilities } from '../src/workflow/contract-compat.ts';

test('a reader that reads a subset of producer fields with compatible types is compatible', () => {
  const producer = z.strictObject({ id: z.string(), mode: z.enum(['fixture', 'research']), revision: z.number().int(), extra: z.boolean() });
  const reader = z.object({ id: z.string(), mode: z.enum(['fixture', 'research', 'archived']), revision: z.number() });
  assert.deepEqual(readerIncompatibilities(reader, producer), []);
});

test('a field the reader requires but the producer never emits is reported with its path', () => {
  const producer = z.strictObject({ project: z.strictObject({ id: z.string() }) });
  const reader = z.object({ project: z.object({ id: z.string(), name: z.string() }) });
  assert.deepEqual(readerIncompatibilities(reader, producer), ['project.name: missing in producer']);
});

test('an optional producer field read as required, and narrower reader enums, are incompatible', () => {
  const producer = z.strictObject({ note: z.string().optional(), state: z.enum(['a', 'b', 'c']) });
  const reader = z.object({ note: z.string(), state: z.enum(['a', 'b']) });
  assert.deepEqual(readerIncompatibilities(reader, producer), [
    'note: producer may omit a required field',
    'state: producer value "c" is not accepted',
  ]);
});

test('arrays, unions, literals, nullable and optional readers are checked structurally', () => {
  const producer = z.strictObject({
    refs: z.array(z.union([z.literal('E1'), z.string().regex(/^[a-z]+$/)])),
    when: z.string().nullable(),
    count: z.literal(3),
    maybe: z.number().optional(),
  });
  const ok = z.object({ refs: z.array(z.string()), when: z.string().nullable(), count: z.number(), maybe: z.number().optional() });
  assert.deepEqual(readerIncompatibilities(ok, producer), []);
  const bad = z.object({ refs: z.array(z.number()), when: z.string(), count: z.string() });
  assert.deepEqual(readerIncompatibilities(bad, producer), [
    'refs[]: producer emits string, reader expects number',
    'when: producer may emit null',
    'count: producer emits number, reader expects string',
  ]);
});

test('unknown readers accept anything and type mismatches at the root are reported', () => {
  assert.deepEqual(readerIncompatibilities(z.unknown(), z.strictObject({ a: z.string() })), []);
  assert.deepEqual(readerIncompatibilities(z.string(), z.boolean()), ['(root): producer emits boolean, reader expects string']);
});
