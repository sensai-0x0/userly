// Reader/producer contract compatibility (RF-02). A consumer may keep a tolerant reader schema
// (extra producer fields allowed), but every field it declares must be one the producer emits,
// with a type that accepts every value the producer can produce. Pure and deterministic: it inspects
// schema definitions only and never parses data.

type Def = { readonly type: string; readonly [key: string]: unknown };
type Schema = { readonly _zod: { readonly def: Def } };

const defOf = (schema: unknown): Def => (schema as Schema)._zod.def;

/** Remove wrappers that do not change which values are accepted on the wire. */
function strip(schema: unknown): Def {
  let def = defOf(schema);
  while (def.type === 'readonly' || def.type === 'default' || def.type === 'pipe' || def.type === 'nonoptional') {
    def = defOf(def.type === 'pipe' ? def.in : def.innerType);
  }
  return def;
}

interface Peeled { readonly def: Def; readonly optional: boolean; readonly nullable: boolean }

function peel(schema: unknown): Peeled {
  let def = strip(schema);
  let optional = false;
  let nullable = false;
  while (def.type === 'optional' || def.type === 'nullable') {
    if (def.type === 'optional') optional = true;
    else nullable = true;
    def = strip(def.innerType);
  }
  return { def, optional, nullable };
}

function kind(def: Def): string {
  if (def.type === 'literal') return typeof (def.values as readonly unknown[])[0];
  if (def.type === 'enum') return 'string';
  return def.type;
}

const enumValues = (def: Def): readonly unknown[] =>
  def.type === 'enum' ? Object.values(def.entries as Record<string, unknown>) : (def.values as readonly unknown[]);

const at = (path: string) => (path === '' ? '(root)' : path);
const field = (path: string, key: string) => (path === '' ? key : path + '.' + key);

function checkValues(reader: Def, producer: Def, path: string, issues: string[]) {
  const accepted = new Set(enumValues(reader));
  if (producer.type !== 'enum' && producer.type !== 'literal') {
    issues.push(`${at(path)}: producer emits any ${kind(producer)}, reader expects fixed values`);
    return;
  }
  for (const value of enumValues(producer)) {
    if (!accepted.has(value)) issues.push(`${at(path)}: producer value ${JSON.stringify(value)} is not accepted`);
  }
}

function checkObject(reader: Def, producer: Def, path: string, issues: string[]) {
  const readerShape = reader.shape as Record<string, unknown>;
  const producerShape = producer.shape as Record<string, unknown>;
  for (const [key, readerField] of Object.entries(readerShape)) {
    if (key in producerShape) check(readerField, producerShape[key], field(path, key), issues);
    else if (!peel(readerField).optional) issues.push(`${field(path, key)}: missing in producer`);
  }
}

function checkBase(reader: Def, producer: Def, path: string, issues: string[]) {
  if (reader.type === 'enum' || reader.type === 'literal') return checkValues(reader, producer, path, issues);
  if (reader.type === 'object' && producer.type === 'object') return checkObject(reader, producer, path, issues);
  if (reader.type === 'array' && producer.type === 'array') return check(reader.element, producer.element, path + '[]', issues);
  if (reader.type === 'record' && producer.type === 'record') return check(reader.valueType, producer.valueType, path + '{}', issues);
  if (kind(reader) !== kind(producer)) issues.push(`${at(path)}: producer emits ${kind(producer)}, reader expects ${kind(reader)}`);
}

function check(readerSchema: unknown, producerSchema: unknown, path: string, issues: string[]): void {
  const reader = peel(readerSchema);
  if (reader.def.type === 'unknown' || reader.def.type === 'any') return;
  const producer = peel(producerSchema);
  if (producer.optional && !reader.optional) issues.push(`${at(path)}: producer may omit a required field`);
  if (producer.nullable && !reader.nullable) issues.push(`${at(path)}: producer may emit null`);
  if (producer.def.type === 'union') {
    for (const option of producer.def.options as readonly unknown[]) check(readerSchema, option, path, issues);
    return;
  }
  if (reader.def.type === 'union') {
    const fits = (reader.def.options as readonly unknown[]).some((option) => {
      const trial: string[] = [];
      check(option, producerSchema, path, trial);
      return trial.length === 0;
    });
    if (!fits) issues.push(`${at(path)}: no reader option accepts the producer value`);
    return;
  }
  checkBase(reader.def, producer.def, path, issues);
}

/** Every way a value valid for `producer` can be rejected by `reader`. Empty means compatible. */
export function readerIncompatibilities(reader: unknown, producer: unknown): string[] {
  const issues: string[] = [];
  check(reader, producer, '', issues);
  return [...new Set(issues)];
}
