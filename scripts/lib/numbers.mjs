// The numbers that stand inside sentences, by the name of their block, and how each language writes them

const decimal = (value) => ({ value, digits: 1 });
const percent = (value) => ({ value, digits: 1, unit: '%' });
const date = (value) => ({ date: value });

export const NUMBERS = {
  'endpoints.count': ({ endpoints }) => endpoints.length,
  collections: ({ models }) => models.filter((model) => !model.embedded).length,
  pages: ({ pages }) => pages.length,
  languages: ({ languages }) => languages.length,
  'languages.names': ({ languages }) => languages.map(({ name }) => name).join(', '),
  keys: ({ keys }) => keys,
  'server.files': ({ testFiles }) => testFiles.server,
  'client.files': ({ testFiles }) => testFiles.client,
  'server.tests': ({ measured }) => measured.server.tests,
  'server.lines': ({ measured }) => percent(measured.server.lines),
  'server.branches': ({ measured }) => percent(measured.server.branches),
  'client.tests': ({ measured }) => measured.client.tests,
  'client.lines': ({ measured }) => percent(measured.client.lines),
  'client.utils': ({ measured }) => percent(measured.client.utils),
  'client.hooks': ({ measured }) => percent(measured.client.hooks),
  'unit.tests': ({ measured }) => measured.server.tests + measured.client.tests,
  'chrome.tests': ({ measured }) => measured.chrome.passed + measured.chrome.skipped,
  'chrome.passed': ({ measured }) => measured.chrome.passed,
  'chrome.skipped': ({ measured }) => measured.chrome.skipped,
  'smoke.passed': ({ measured }) => measured.smoke.passed,
  'smoke.skipped': ({ measured }) => measured.smoke.skipped,
  'smoke.flows': ({ measured }) => (measured.smoke.passed + measured.smoke.skipped) / 2,
  'build.firstLoad': ({ measured }) => ({ value: measured.build.firstLoadKb, digits: 0, unit: ' kB' }),
  'build.precache': ({ measured }) => measured.build.precache,
  'measured.date': ({ measured }) => date(measured.date),
  'measured.node': ({ measured }) => measured.node,
  'lighthouse.date': ({ measured }) => date(measured.lighthouse.date),
  'lighthouse.welcome.desktop': ({ measured }) => measured.lighthouse.welcome.desktop,
  'lighthouse.welcome.phone': ({ measured }) => measured.lighthouse.welcome.phone,
  'lighthouse.dashboard.desktop': ({ measured }) => measured.lighthouse.dashboard.desktop,
  'lighthouse.dashboard.phone': ({ measured }) => measured.lighthouse.dashboard.phone,
  'lighthouse.lcp': ({ measured }) => decimal(measured.lighthouse.welcome.lcp),
};

const LOCALES = { en: 'en-US', vi: 'vi-VN' };

const writeDate = (iso, language) => {
  const [year, month, day] = iso.split('-').map(Number);
  if (language === 'vi') return `${day}/${month}/${year}`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(year, month - 1, day));
};

// 1551 → 1,551 in English and 1.551 in Vietnamese; [97, 98] → 97–98; text stays as it is
export function writeNumber(fact, language) {
  if (typeof fact === 'string') return fact;
  if (fact.date) return writeDate(fact.date, language);
  const { value, digits = 0, unit = '' } = typeof fact === 'number' || Array.isArray(fact) ? { value: fact } : fact;
  const write = (number) => new Intl.NumberFormat(LOCALES[language], { maximumFractionDigits: digits }).format(number);
  const range = [...new Set([value].flat().map(write))];
  return `${range.join('–')}${unit}`;
}
