import { fail } from "../errors.ts";

// Two devices that change the same thing: the slower one must not write over what it has never seen. Every document counts
// its changes (version, from Mongoose), the client says which version it had in front of it, and a write on top of an older
// one is refused with the newest data in the answer. A client that says nothing is not checked, like before.
export const versioned = { versionKey: "version", optimisticConcurrency: true } as const;

// newest: the document as the API shows it, only asked for when it is needed
export async function checkVersion(document: { version?: number }, seen: number | undefined, newest: () => unknown) {
  if (seen === undefined || seen === (document.version ?? 0)) return;
  throw fail("VERSION_CONFLICT", "This was changed on another device in the meantime", await newest());
}
