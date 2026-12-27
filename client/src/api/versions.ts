// Every document counts its changes (`version`). An edit names the version it was made from, and the API refuses to write over a
// newer one (409 VERSION_CONFLICT, with the newest document). The person is told, looks at it, and may then save on top of it:
// from that moment on, that newest version counts as seen.

export interface Versioned {
  _id: string;
  version?: number;
}

const newest = new Map<string, number>(); // the version by the id

export const noteNewest = ({ _id, version = 0 }: Versioned) => newest.set(_id, version);

// For the body of an edit. Undefined for a copy from before versions existed: the API checks nothing then.
export function seenVersion({ _id, version }: Versioned) {
  const known = newest.get(_id);
  return known === undefined ? version : Math.max(known, version ?? 0);
}
