import jwt from "jsonwebtoken";

// The token says who the user is (sub = subject) and which token version it belongs to (tv). Raising User.tokenVersion makes
// every token from before invalid, which logs out every device. It is signed, not encrypted: never put secrets in it.
export interface TokenPayload {
  id: string;
  version: number;
  // Seconds since 1970, like every time in a token
  issuedAt: number;
}

const secret = () => process.env.JWT_SECRET!;

const DAY_SECONDS = 24 * 60 * 60;
// Somebody who opens the app at least once in three months never has to log in again: a token that is older than a day is exchanged
// for a new one on the way (requireAuth.ts).
const SESSION_DAYS = 90;
let sessionSeconds = SESSION_DAYS * DAY_SECONDS;
// The API of the browser tests has short sessions, so nothing it makes is good for long
export const setSessionLength = (seconds: number) => {
  sessionSeconds = seconds;
};
export const isDayOld = ({ issuedAt }: Pick<TokenPayload, "issuedAt">) => Date.now() / 1000 - issuedAt > DAY_SECONDS;

export const signToken = ({ _id, tokenVersion }: { _id: unknown; tokenVersion?: number | null }) =>
  jwt.sign({ sub: String(_id), tv: tokenVersion ?? 0 }, secret(), { expiresIn: sessionSeconds });

// null for a token with a wrong signature, one that is malformed and one that has expired. A token made before tokenVersion
// existed has no "tv"; it counts as version 0.
export function readToken(token: string): TokenPayload | null {
  try {
    const { sub, tv = 0, iat = 0 } = jwt.verify(token, secret()) as { sub?: string; tv?: number; iat?: number };
    return sub ? { id: sub, version: tv, issuedAt: iat } : null;
  } catch {
    return null;
  }
}
