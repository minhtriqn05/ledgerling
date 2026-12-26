import { fileURLToPath } from 'node:url';
import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';

const MEMORY = fileURLToPath(new URL('../src/utils/compilerMemory.js', import.meta.url)).replaceAll('\\', '/');

// The compiled components import their memory from react/compiler-runtime. They get the one of src/utils/compilerMemory.js,
// which can be emptied; only that file gets React's own.
const compilerMemory = {
  name: 'ledgerling-compiler-memory',
  enforce: 'pre',
  resolveId: {
    filter: { id: /^react\/compiler-runtime$/ },
    handler: (_id, importer) => (importer?.replaceAll('\\', '/').split('?')[0] === MEMORY ? null : MEMORY),
  },
};

// How the build and the unit tests read the components: JSX, then the React Compiler, which draws a component again only when
// something it shows has changed. The compiler counts on the rules of React (eslint.config.js); a component that breaks one is
// left as it is. It also reads x.id while the component is drawn when only a click handler uses it: x may not be missing then.
export const reactPlugins = () => [compilerMemory, react(), babel({ presets: [reactCompilerPreset()] })];
