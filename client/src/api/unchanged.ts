// The last answers and their ETag. The API answers 304, "nothing has changed since then", and the answer of that time counts
// again: the server has almost nothing to do, and a phone almost nothing to download. They live in the memory of this page
// only, because the cache of the browser would still have the amounts after a log out.

type Answer = { data: unknown; headers: Record<string, string> };
type Token = string | null;

const MOST = 60;
const answers = new Map<string, { token: Token; etag: string; answer: Answer }>(); // by address

export function etagOf(address: string, token: Token) {
  const known = answers.get(address);
  return known?.token === token ? known.etag : undefined;
}

export const answerAgain = (address: string) => answers.get(address)?.answer;

export function rememberAnswer(address: string, token: Token, answer: Answer) {
  const { etag } = answer.headers;
  answers.delete(address);
  if (!etag) return;
  answers.set(address, { token, etag, answer });
  // The one that was not used for the longest time stands first
  const [oldest] = answers.keys();
  if (answers.size > MOST && oldest !== undefined) answers.delete(oldest);
}

export const forgetEtags = () => answers.clear();
