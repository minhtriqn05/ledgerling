import type { Language } from "../languages.ts";
import { createMemory } from "../memory.ts";

// What the checks of a token need to know of an account. Every request asks for it, so it is remembered for a minute;
// modules/users/User.ts forgets it as soon as the account changes.
export interface Account {
  email: string;
  role: "user" | "admin";
  status: "active" | "disabled";
  tokenVersion: number;
  dataVersion: number;
  // The day in Vietnam on which this account was used last
  seenOn?: string;
  preferences?: { language?: Language | null } | null;
}

export const accounts = createMemory<Account | null>(60 * 1000);
