import { pathToFileURL } from 'node:url';
import { inRepo, isText } from './repo.mjs';

// The addresses of Ledgerling itself. The app and the API each keep them in one file (src/config/links.js); every other
// place, from the README to the workflows, has to say the same.

const SOURCES = ['client/src/config/links.js', 'server/src/config/links.js'];

// Anything that looks like the app, the API or the repository, whatever the exact name is, with or without https://
const LOOKS_LIKE = {
  APP_URL: /(?:https:\/\/)?[\w-]*ledgerling[\w-]*\.vercel\.app/g,
  API_ORIGIN: /(?:https:\/\/)?[\w-]*ledgerling[\w-]*\.onrender\.com/g,
  REPO_URL: /(?:https:\/\/)?github\.com\/[\w-]+\/ledgerling(?![\w-])/g,
};
// The right address, written the way it was found
const asFound = (found, address) => (found.startsWith('https://') ? address : address.replace('https://', ''));

export async function readAddresses() {
  const [client, server] = await Promise.all(SOURCES.map((path) => import(pathToFileURL(inRepo(path)))));
  const pick = ({ APP_URL, API_ORIGIN, REPO_URL }) => ({ APP_URL, API_ORIGIN, REPO_URL });
  return { client: pick(client), server: pick(server) };
}

// History keeps the addresses of its day, and a test may invent some
const isChecked = (path) => isText(path) && !path.startsWith('docs/review/') && !/\.test\.jsx?$|package-lock\.json$|^scripts\/tests\//.test(path);

export const withOwnAddresses = (text, addresses) =>
  Object.entries(LOOKS_LIKE).reduce((result, [name, pattern]) => result.replace(pattern, (found) => asFound(found, addresses[name])), text);

export function wrongAddresses({ files, read, addresses: { client, server } }) {
  const between = Object.keys(LOOKS_LIKE).filter((name) => client[name] !== server[name]);
  return [
    ...between.map((name) => `${name} is ${client[name]} in the app, but ${server[name]} in the API`),
    ...files.filter(isChecked).flatMap((path) =>
      read(path).split('\n').flatMap((line, index) =>
        Object.entries(LOOKS_LIKE).flatMap(([name, pattern]) =>
          [...line.matchAll(pattern)].filter(([found]) => found !== asFound(found, client[name])).map(([found]) => `${path}:${index + 1}: ${found}, but ${name} is ${client[name]}`)
        )
      )
    ),
  ];
}
