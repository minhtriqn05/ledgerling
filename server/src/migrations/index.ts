import unusedIndexes from "./001-unused-indexes.ts";
import type { Migration } from "./migration.ts";

// In their order. One that has been applied somewhere is never changed again: a correction is a new one.
export const MIGRATIONS: Record<string, Migration> = {
  "001-unused-indexes": unusedIndexes,
};
