// Every POST has a key of its own (the Idempotency-Key header). When no answer came, nobody knows whether the server has saved it:
// the same request sent again soon after ("Try again", a second press on Save) has the same key, and the server then gives the
// answer of the first one instead of saving it twice.

const STILL_THE_SAME_MS = 10 * 60 * 1000;
const lost = new Map<string, { key: string; at: number }>(); // the request -> { key, at }

type Text = string | null | undefined;
const nameOf = (url: string, text: Text, token: Text) => `${token}\n${url}\n${text}`;

export function keyFor(url: string, text: Text, token: Text) {
  const before = lost.get(nameOf(url, text, token));
  return before && Date.now() - before.at < STILL_THE_SAME_MS ? before.key : crypto.randomUUID();
}

// answered: the API said something. A 5xx may come from a proxy in front of a server that is still at work.
export function noteSent(url: string, text: Text, token: Text, key: string, answered: boolean) {
  const name = nameOf(url, text, token);
  if (answered) lost.delete(name);
  else lost.set(name, { key, at: Date.now() });
}
