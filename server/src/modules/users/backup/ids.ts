import { createHash } from "node:crypto";

// A backup can be brought into another account, where its ids may already belong to the documents of somebody else. So everything
// gets a new id that follows from the old one and the account: the same file, brought in once more, names the same documents again,
// and what is already there is not added twice.
export const newIdIn = (userId: string) => (old: string) => createHash("sha256").update(`${userId}:${old}`).digest("hex").slice(0, 24);
