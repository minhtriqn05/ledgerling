import jwt, { type SignOptions } from "jsonwebtoken";

// The token says who the user is (sub = subject) and which token version it belongs to (tv). Raising User.tokenVersion makes
// every token from before invalid, which logs out every device. It is signed, not encrypted: never put secrets in it.
export interface TokenPayload {
  id: string;
  version: number;
}

const secret = () => process.env.JWT_SECRET!;

export const signToken = ({ _id, tokenVersion }: { _id: unknown; tokenVersion?: number | null }) =>
  jwt.sign({ sub: String(_id), tv: tokenVersion ?? 0 }, secret(), {
    expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"],
  });

// null for a token with a wrong signature, one that is malformed and one that has expired. A token made before tokenVersion
// existed has no "tv"; it counts as version 0.
export function readToken(token: string): TokenPayload | null {
  try {
    const { sub, tv = 0 } = jwt.verify(token, secret()) as { sub?: string; tv?: number };
    return sub ? { id: sub, version: tv } : null;
  } catch {
    return null;
  }
}
