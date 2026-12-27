import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inRepo, readJson, readText, repoFiles } from './repo.mjs';

// What the documents say about Ledgerling, read from the code itself. Numbers that only a real run can tell (tests,
// coverage, sizes) come from docs/measured.json, which a green `npm run ci:local` writes. Lighthouse is measured by hand.
// The server packages must be installed: the API description and the schemas are the real modules, not copies.

const load = (path) => import(pathToFileURL(inRepo(path)));

async function describeServer() {
  const [{ API, API_INFO }, { describeApi }] = await Promise.all([load('server/src/api.ts'), load('server/src/core/http/openapi.ts')]);
  return describeApi(API, API_INFO);
}

const endpointsOf = ({ paths }) =>
  Object.entries(paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, { summary, security }]) => ({
      method: method.toUpperCase(),
      path: path.replace(/\{(\w+)\}/g, ':$1'),
      auth: path.startsWith('/admin') ? 'Admin' : security?.length ? 'JWT' : '–',
      summary,
    }))
  );

const TYPES = { ObjectId: 'ObjectId', String: 'string', Number: 'number', Boolean: 'boolean', Date: 'date' };
const entityName = (model) => model.replace(/(?<=[a-z])(?=[A-Z])/g, '_').toUpperCase();

// A list of documents with ids of their own is drawn as an entity: Goal.contributions → CONTRIBUTION. A list without ids is
// only a field.
const isEntity = ({ instance, schema }) => instance === 'Array' && Boolean(schema?.path('_id'));

function fieldsOf(schema) {
  const fields = new Map();
  for (const [path, type] of Object.entries(schema.paths)) {
    if (path === '__v' || isEntity(type)) continue;
    const { instance, options, embeddedSchemaType } = type;
    const [name, inner] = path.split('.');
    const list = instance === 'Array' && `${TYPES[embeddedSchemaType?.instance] ?? 'object'}_array`;
    fields.set(name, {
      name,
      type: inner ? 'object' : list || TYPES[instance] || 'object',
      key: name === '_id' ? 'PK' : options.ref ? 'FK' : options.unique ? 'UK' : '',
      ref: options.ref && entityName(options.ref),
      required: Boolean(options.required),
      values: inner ? [] : (options.enum ?? []).filter((value) => value !== null),
    });
  }
  // _id and the timestamps are added by Mongoose at the end; a reader expects the id first
  return [...fields.values()].sort((a, b) => (b.name === '_id') - (a.name === '_id'));
}

// A file of the server whose name starts with a capital letter is a model, and nothing else is
const isModel = (path) => /^server\/src\/(\w+\/)+[A-Z]\w+\.ts$/.test(path);
const byName = (a, b) => basename(a).localeCompare(basename(b));

async function readModels(files) {
  const models = [];
  for (const file of files.filter(isModel).sort(byName)) {
    const { default: model } = await load(file);
    models.push({ name: entityName(model.modelName), collection: model.collection.name, fields: fieldsOf(model.schema) });
    for (const [path, type] of Object.entries(model.schema.paths)) {
      if (isEntity(type)) models.push({ name: entityName(path.replace(/s$/, '')), embedded: true, fields: fieldsOf(type.schema) });
    }
  }
  return models;
}

const readPages = () =>
  [...readText('client/src/App.tsx').matchAll(/<Route\s+path="([^"]+)"\s+element=\{<(\w+)/g)].map(([, path, component]) => ({ path, component }));

function readEnvironment(files, folder) {
  const names = [...readText(`${folder}/.env.example`).matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map(([, name]) => name);
  // e2e.ts is never deployed: docs/testing.md explains its two ports
  const code = files.filter((path) => path.startsWith(`${folder}/src/`) && /\.[jt]sx?$/.test(path) && !/\.test\.|\/e2e\.ts$/.test(path));
  const used = code.flatMap((path) => [...readText(path).matchAll(/\b(?:process|import\.meta)\.env\.([A-Z][A-Z0-9_]+)/g)].map(([, name]) => name));
  // MODE, DEV and PROD are set by Vite itself
  return [...new Set([...names, ...used])].filter((name) => folder === 'server' || name.startsWith('VITE_'));
}

const countKeys = (value) => (typeof value === 'string' ? 1 : Object.values(value).reduce((sum, inner) => sum + countKeys(inner), 0));

// { react: 19, vite: 8 ... }: the main version of every package of the three package.json files
function readVersions(packages) {
  const ranges = Object.assign({}, ...packages.flatMap(({ dependencies, devDependencies }) => [devDependencies, dependencies]));
  const major = (range) => Number(range.match(/\d+/)[0]);
  return { ...Object.fromEntries(Object.entries(ranges).map(([name, range]) => [name, major(range)])), node: major(packages[0].engines.node) };
}

export async function readFacts() {
  const files = repoFiles();
  const [root, server, client] = ['', 'server/', 'client/'].map((folder) => readJson(`${folder}package.json`));
  const { LANGUAGES } = await load('client/src/i18n/languages.ts');
  const api = await describeServer();
  return {
    files,
    api,
    endpoints: endpointsOf(api),
    models: await readModels(files),
    pages: readPages(),
    languages: LANGUAGES,
    keys: countKeys(readJson('client/src/locales/en.json')),
    environment: { server: readEnvironment(files, 'server'), client: readEnvironment(files, 'client') },
    scripts: { root: root.scripts, server: server.scripts, client: client.scripts },
    versions: readVersions([root, server, client]),
    testFiles: {
      server: files.filter((path) => /^server\/(src|tests)\/.*\.test\.js$/.test(path)).length,
      client: files.filter((path) => /^client\/(src|scripts)\/.*\.test\.jsx?$/.test(path)).length,
    },
    measured: readJson('docs/measured.json'),
  };
}
