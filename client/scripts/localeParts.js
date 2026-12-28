import { readFileSync } from 'node:fs';

// Which texts come later than the first ones, by their first name in src/locales/*.json. Whoever only looks at the landing
// page does not download the words of the admin page. Everything else is shared: it is there from the first moment.
export const LATER = {
  welcome: ['welcome', 'legal'],
  admin: ['admin'],
  app: [
    'dashboard', 'transactions', 'import', 'quickAdd', 'categories', 'budgets', 'recurring', 'goals', 'reports', 'insights',
    'notifications', 'settings', 'avatar', 'onboarding', 'tour', 'commandPalette', 'wallets', 'debts', 'shortcuts',
    'outbox', 'update', 'entry', 'details', 'monthFacts', 'categoryBars', 'balances',
  ],
};
const isLater = (name) => Object.values(LATER).some((names) => names.includes(name));
const belongs = (name, part) => (part === 'shared' ? !isLater(name) : LATER[part].includes(name));

const PREFIX = '\0ledgerling-texts/';

// import texts from './vi.json?part=app' gives only that part of the file. The files themselves stay whole: one for each
// language is what somebody who translates wants to open.
// Each part is a module with a name of its own (…/app/…/vi.js): under the name of the file, Vite would read it as JSON once more.
export function localeParts() {
  return {
    name: 'ledgerling-locale-parts',
    enforce: 'pre',
    async resolveId(source, importer) {
      const [, address, part] = /^(.+\.json)\?part=(\w+)$/.exec(source) ?? [];
      if (!part) return null;
      const file = await this.resolve(address, importer, { skipSelf: true });
      return `${PREFIX}${part}/${file.id.replace(/\.json$/, '.js')}`;
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const [, part, address] = /^(\w+)\/(.+)\.js$/.exec(id.slice(PREFIX.length));
      const file = `${address}.json`;
      this.addWatchFile(file);
      const texts = Object.entries(JSON.parse(readFileSync(file, 'utf8')));
      return `export default ${JSON.stringify(Object.fromEntries(texts.filter(([name]) => belongs(name, part))))}`;
    },
  };
}
