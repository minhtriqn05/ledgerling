// The last answers and their ETag. The API answers 304, "nothing has changed since then", and the answer of that time counts
// again: the server has almost nothing to do, and a phone almost nothing to download. They live in the memory of this page
// only, because the cache of the browser would still have the amounts after a log out.

const MOST = 60;
const answers = new Map(); // address -> { token, etag, answer }

export function etagOf(address, token) {
  const known = answers.get(address);
  return known?.token === token ? known.etag : undefined;
}

export const answerAgain = (address) => answers.get(address)?.answer;

export function rememberAnswer(address, token, answer) {
  const { etag } = answer.headers;
  answers.delete(address);
  if (!etag) return;
  answers.set(address, { token, etag, answer });
  // The one that was not used for the longest time stands first
  if (answers.size > MOST) answers.delete(answers.keys().next().value);
}

export const forgetEtags = () => answers.clear();
