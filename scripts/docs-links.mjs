// npm run docs:links
// Opens every address the documents, the app, the API and the emails show, and tells which ones are dead or have moved
// for good. Only for a computer, never for the CI: somebody else's website being down must not fail a pull request.
import { readAddresses } from './lib/addresses.mjs';
import { addressesIn, openAddress } from './lib/web.mjs';
import { isText, readText, repoFiles } from './lib/repo.mjs';

const AT_ONCE = 6;
const { client } = await readAddresses();
const isShown = (path) => isText(path) && !/package-lock\.json$|\.test\.jsx?$|^server\/tests\/|^scripts\/tests\/|^docs\/review\//.test(path);

// The examples of a device that takes notifications: no page, and only the server of the browser knows them
const isExample = (url) => url.startsWith('https://fcm.googleapis.com/fcm/send');

const places = new Map();
for (const path of repoFiles().filter(isShown)) {
  for (const { url, line } of addressesIn(readText(path)).filter((found) => !isExample(found.url))) places.set(url, [...(places.get(url) ?? []), `${path}:${line}`]);
}

// The free server of the API sleeps when nobody uses it, and answers 503 until it is awake
for (let left = 20; left > 0 && (await openAddress(`${client.API_ORIGIN}/api/health`)).state !== 'ok'; left -= 1) await new Promise((resolve) => setTimeout(resolve, 5000));

const queue = [...places.keys()].sort();
const results = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    while (queue.length) {
      const url = queue.shift();
      results.push({ url, ...(await openAddress(url)) });
    }
  })
);

// The pages of the app and the API change with the deploy of this code: the live smoke test opens them afterwards
const isOurs = ({ url }) => [client.APP_URL, client.API_ORIGIN].some((address) => url.startsWith(address));
const show = (title, list) => {
  if (!list.length) return;
  console.log(`\n${title}`);
  for (const { url, note } of list) console.log(`  ${url}  ${note}\n      ${places.get(url).slice(0, 3).join('  ')}`);
};
const failed = results.filter(({ state }) => state === 'dead' || state === 'moved');
show('Dead or moved for good, to be fixed:', failed.filter((result) => !isOurs(result)));
show('Pages of Ledgerling that the live site does not have yet:', failed.filter(isOurs));
show('Refused to answer a program, open them by hand:', results.filter(({ state }) => state === 'blocked'));
const wrong = failed.filter((result) => !isOurs(result)).length;
console.log(`\n${results.length} addresses opened, ${results.filter(({ state }) => state === 'ok').length} fine, ${wrong} to fix`);
process.exit(wrong ? 1 : 0);
