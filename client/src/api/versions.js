// Every document counts its changes (`version`). An edit names the version it was made from, and the API refuses to write over a
// newer one (409 VERSION_CONFLICT, with the newest document). The person is told, looks at it, and may then save on top of it:
// from that moment on, that newest version counts as seen.

const newest = new Map(); // id -> version

export const noteNewest = ({ _id, version }) => newest.set(_id, version);

// For the body of an edit. Undefined for a copy from before versions existed: the API checks nothing then.
export function seenVersion({ _id, version }) {
  return newest.has(_id) ? Math.max(newest.get(_id), version ?? 0) : version;
}
