import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Enforces the design language (docs/design/userly-unified/README.md §4, design review §4.2):
// colours, type sizes, weights, radii and layers come only from src/styles/tokens.css.
const directory = join(import.meta.dirname, '..', 'src', 'styles');
const sheets = readdirSync(directory).filter((file) => file.endsWith('.css') && file !== 'tokens.css')
  .map((file) => ({ file, css: readFileSync(join(directory, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));

function values(property: string) {
  const pattern = new RegExp(`(?:^|[;{\\s])${property}:\\s*([^;}]+)`, 'g');
  return sheets.flatMap(({ file, css }) => [...css.matchAll(pattern)].map((match) => ({ file, value: match[1].trim() })));
}

function offenders(property: string, allowed: (value: string) => boolean) {
  return values(property).filter(({ value }) => !allowed(value)).map(({ file, value }) => `${file}: ${property}: ${value}`);
}

test('no raw colours outside tokens.css', () => {
  const raw = sheets.flatMap(({ file, css }) => [...css.matchAll(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi)].map((match) => `${file}: ${match[0]}`));
  assert.deepEqual(raw, []);
});

test('font sizes use the seven-step type scale', () => {
  const scale = /^var\(--text-(xs|sm|md|lg|xl|2xl|hero)\)$/;
  assert.deepEqual(offenders('font-size', (value) => scale.test(value) || value === '100%' || value === '.92em' || value === 'inherit'), []);
});

test('only three font weights are used', () => {
  assert.deepEqual(offenders('font-weight', (value) => ['400', '500', '600', 'inherit'].includes(value)), []);
});

test('radii come from tokens', () => {
  const token = /^(?:var\(--r-(xs|sm|md|lg|pill)\)|0|50%)$/;
  assert.deepEqual(offenders('border-radius', (value) => value.split(/\s+/).every((part) => token.test(part))), []);
});

test('layers come from tokens, apart from local stacking inside one component', () => {
  assert.deepEqual(offenders('z-index', (value) => /^var\(--z-[a-z]+\)$/.test(value) || value === '1'), []);
});
