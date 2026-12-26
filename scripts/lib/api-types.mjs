export const SCHEMA = 'client/src/api/schema.ts';

// The types of the API for the client, written from the OpenAPI description of the server (npm run docs:sync puts them in
// client/src/api/schema.ts, and docs:check fails when they are old). So a field that the server renames is a red line in the
// client at once.

const PLAIN = { string: 'string', number: 'number', integer: 'number', boolean: 'boolean' };
const quoted = (value) => (typeof value === 'string' ? `'${value.replaceAll("'", "\\'")}'` : String(value));
const nameOf = (key) => (/^[\w$]+$/.test(key) ? key : quoted(key));
const indented = (text) => text.replaceAll('\n', '\n  ');
// "null" once and at the end, and no single words next to "any text"
function oneOf(types) {
  const all = new Set(types.filter(Boolean).flatMap((type) => (/[{(]/.test(type) ? [type] : type.split(' | '))));
  const hasNull = all.delete('null');
  const list = [...all].filter((type) => !(all.has('string') && type.startsWith("'")));
  return [...list, ...(hasNull ? ['null'] : [])].join(' | ');
}

function block(fields) {
  if (fields.length === 0) return 'Record<string, never>';
  return `{\n${fields.map(({ key, optional, type }) => `  ${nameOf(key)}${optional ? '?' : ''}: ${indented(type)};`).join('\n')}\n}`;
}

function objectType({ properties, required = [], additionalProperties }) {
  if (properties) {
    return block(Object.entries(properties).map(([key, schema]) => ({ key, optional: !required.includes(key), type: typeOf(schema) })));
  }
  const isMap = additionalProperties && typeof additionalProperties === 'object';
  return `Record<string, ${isMap ? typeOf(additionalProperties) : 'unknown'}>`;
}

function listType({ items = {} }) {
  const type = typeOf(items);
  return /[|&]/.test(type.replace(/\{[\s\S]*\}/, '')) ? `(${type})[]` : `${type}[]`;
}

function shapeOf(schema) {
  if (schema.$ref) return `Schemas['${schema.$ref.split('/').at(-1)}']`;
  if (schema.enum) return oneOf(schema.enum.filter((one) => one !== null).map(quoted));
  if (schema.anyOf ?? schema.oneOf) return oneOf((schema.anyOf ?? schema.oneOf).map(typeOf));
  if (schema.allOf) return schema.allOf.map(typeOf).join(' & ');
  if (schema.type === 'array') return listType(schema);
  if (schema.type === 'object') return objectType(schema);
  return PLAIN[schema.type] ?? 'unknown';
}

function typeOf(schema) {
  const shape = shapeOf(schema);
  return schema.nullable && shape !== 'unknown' ? oneOf([shape, 'null']) : shape;
}

const bodyOf = (content) => content?.['application/json']?.schema;

// What goes in and what comes out of one route. The parts it does not have are left out.
function routeType({ parameters = [], requestBody, responses }) {
  const query = parameters.filter((one) => one.in === 'query').map(({ name, required, schema }) => ({ key: name, optional: !required, type: typeOf(schema) }));
  const answer = Object.entries(responses).find(([status]) => status.startsWith('2'))[1].content;
  const { data, meta } = bodyOf(answer)?.properties ?? {};
  const parts = [
    query.length > 0 && ['query', block(query)],
    requestBody && ['body', typeOf(bodyOf(requestBody.content))],
    ['data', bodyOf(answer) ? (data ? typeOf(data) : 'undefined') : 'Blob'],
    meta && ['meta', typeOf(meta)],
  ];
  return block(parts.filter(Boolean).map(([key, type]) => ({ key, type })));
}

export function writeApiTypes({ paths, components }) {
  const routes = Object.entries(paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, route]) => ({ key: `${method.toUpperCase()} ${path}`, route }))
  );
  const schemas = Object.entries(components.schemas).map(([key, schema]) => ({ key, type: typeOf(schema) }));
  return [
    '// Written by npm run docs:sync from the OpenAPI description of the server. Do not edit it by hand.',
    `export interface Schemas ${block(schemas)}`,
    `// What each route takes and answers\nexport interface Routes ${block(routes.map(({ key, route }) => ({ key, type: routeType(route) })))}`,
  ].join('\n\n') + '\n';
}

export const oldApiTypes = ({ facts, read }) => (read(SCHEMA) === writeApiTypes(facts.api) ? [] : [`${SCHEMA} is older than the API: npm run docs:sync`]);
