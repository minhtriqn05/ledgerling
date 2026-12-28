import { readText, writeText } from './repo.mjs';

// The server writes the messages for a phone whose app is closed, in the words the app has for its own notifications. Vercel and
// Render only get their own folder of the repository, so the server has a copy: npm run docs:sync writes it, and docs:check
// fails when it is old.
const LANGUAGES = ['en', 'vi', 'fr', 'de', 'es', 'zh-CN', 'ja', 'ko'];
const COPY = 'server/src/modules/push/texts.json';

const pushTexts = () => {
  const texts = LANGUAGES.map((code) => [code, JSON.parse(readText(`client/src/locales/${code}.json`)).notifications.types]);
  return `${JSON.stringify(Object.fromEntries(texts), null, 2)}\n`;
};

export const oldPushTexts = () => (readText(COPY) === pushTexts() ? [] : [`${COPY} is old: npm run docs:sync`]);

export function syncPushTexts() {
  if (oldPushTexts().length === 0) return 0;
  writeText(COPY, pushTexts());
  console.log(`updated ${COPY}`);
  return 1;
}
