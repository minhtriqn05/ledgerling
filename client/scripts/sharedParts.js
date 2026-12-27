import { resolve } from 'node:path';

// The build makes a file of its own for every piece that several pages use, so one page asked for about 100 small files, and
// only starting those requests held back the first screen. The pieces of our own code that many pages share are therefore put
// into one file. What the very first download needs is left where it is: that download may not grow (size-check.js).
const OWN_CODE = /[\\/]src[\\/](components|hooks|utils|data|api|context|config)[\\/]|[\\/]lucide-react[\\/]/;
const START = resolve(import.meta.dirname, '../src/main.tsx');
const SHARED_BY = 4;
// The charts are shared too, and get a file of their own: the Login page has none and does not wait for them
const CHARTS = /[\\/]src[\\/](components[\\/]Chart[\\/]|utils[\\/]chart)/;

const samePath = (id) => id.replaceAll('\\', '/');

// Every module that comes together with `start`, without the ones that an import() asks for later
export function comesWith(start, importsOf) {
  const all = new Set([start]);
  // A Set also hands out what is added to it on the way
  for (const id of all) for (const next of importsOf(id)) all.add(next);
  return all;
}

export function sharedParts(start = START) {
  let first = null;

  function name(id, context) {
    first ??= new Set([...comesWith(samePath(start), (module) => context.getModuleInfo(module)?.importedIds ?? [])].map(samePath));
    // null: the build decides by itself where the module goes
    return first.has(samePath(id)) ? null : 'shared';
  }

  const charts = { name: 'charts', test: CHARTS, minShareCount: 2, priority: 1 };
  const shared = { name, debugName: 'shared', test: OWN_CODE, minShareCount: SHARED_BY };
  return { includeDependenciesRecursively: false, groups: [charts, shared] };
}
